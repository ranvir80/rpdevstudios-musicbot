import { Message, GuildTextBasedChannel, EmbedBuilder } from 'discord.js';
import { Player } from 'shoukaku';
import type { MusicClient } from '../client/MusicClient';
import { CompactTrack, PlayerState, RepeatMode } from '../types';
import { PlayerController } from './PlayerController';
import { createNowPlayingEmbed, createErrorEmbed, createInfoEmbed } from '../utils/embed';
import { scheduleMessageCleanup } from '../utils/cleanup';
import { createLogger } from '../utils/logger';

const log = createLogger('Queue');

export interface QueueConstructOptions {
  guildId: string;
  textChannelId: string;
  voiceChannelId: string;
  player: Player;
  client: MusicClient;
}

type PlayResult = 'playing' | 'idle' | 'error';

const TRANSIENT_NOTICE_TTL_MS = 12_000;
const ERROR_DEDUPE_WINDOW_MS = 500;
const MAX_CONSECUTIVE_FAILURES = 8;

export class Queue {
  public readonly guildId: string;
  public textChannelId: string;
  public voiceChannelId: string;
  public readonly player: Player;
  public readonly client: MusicClient;

  public tracks: CompactTrack[] = [];
  public current: CompactTrack | null = null;
  public previous: CompactTrack | null = null;

  public state: PlayerState = PlayerState.IDLE;
  public repeatMode: RepeatMode = RepeatMode.OFF;
  public autoplay = false;
  public volume = 100;

  private readonly history: Set<string> = new Set();
  private static readonly MAX_HISTORY_SIZE = 50;

  private readonly controller: PlayerController;
  private nowPlayingMessage: Message | null = null;
  private npSendChain: Promise<void> = Promise.resolve();
  private inactivityTimeout: NodeJS.Timeout | null = null;
  private emptyChannelTimeout: NodeJS.Timeout | null = null;
  private stuckWatchdog: NodeJS.Timeout | null = null;
  private lastWatchdogPos = -1;
  private lastWatchdogTrack: string | null = null;
  private watchdogStaleTicks = 0;

  private isDestroyed = false;
  private isAdvancing = false;
  private pendingAdvance = false;
  private isProcessingAutoplay = false;
  private lastErrorAt = 0;

  constructor(options: QueueConstructOptions) {
    this.guildId = options.guildId;
    this.textChannelId = options.textChannelId;
    this.voiceChannelId = options.voiceChannelId;
    this.player = options.player;
    this.client = options.client;
    this.volume = this.client.config.defaultVolume;

    void this.player.setGlobalVolume(this.volume).catch(() => null);
    this.controller = new PlayerController(this, this.player);
  }

  private addToHistory(identifier: string): void {
    if (!identifier) return;
    this.history.delete(identifier);
    this.history.add(identifier);
    if (this.history.size > Queue.MAX_HISTORY_SIZE) {
      const oldest = this.history.values().next().value;
      if (oldest) this.history.delete(oldest);
    }
  }

  /**
   * Enqueues tracks subject to MAX_QUEUE_SIZE. Returns `{ added, position, startedImmediately }`.
   */
  public enqueue(
    input: CompactTrack | CompactTrack[],
    playImmediately = true
  ): { added: number; dropped: number; position: number; startedImmediately: boolean } {
    if (this.isDestroyed) {
      return { added: 0, dropped: 0, position: 0, startedImmediately: false };
    }

    this.cancelInactivityTimer();

    const incoming = Array.isArray(input) ? input : [input];
    const maxQueue = this.client.config.maxQueueSize;
    const room = Math.max(0, maxQueue - this.tracks.length);
    const toAdd = incoming.slice(0, room);
    const dropped = incoming.length - toAdd.length;

    const positionBefore = this.tracks.length;
    this.tracks.push(...toAdd);

    const shouldStart = playImmediately && !this.current && !this.isAdvancing && toAdd.length > 0;
    if (shouldStart) {
      void this.play();
    }

    return {
      added: toAdd.length,
      dropped,
      position: shouldStart ? 0 : positionBefore + 1,
      startedImmediately: shouldStart,
    };
  }

  /**
   * Race-free playback driver: if another transition triggers while `play()` is
   * running, `pendingAdvance` ensures it runs immediately afterward instead of being dropped.
   */
  public async play(): Promise<void> {
    if (this.isDestroyed) return;

    if (this.isAdvancing) {
      this.pendingAdvance = true;
      return;
    }

    this.isAdvancing = true;
    try {
      let consecutiveFailures = 0;
      do {
        this.pendingAdvance = false;
        while (!this.isDestroyed) {
          const result = await this.playNext();
          if (result !== 'error') break;

          consecutiveFailures += 1;
          if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
            log.warn(
              `Too many consecutive failures (${consecutiveFailures}) in guild ${this.guildId}; going idle.`
            );
            await this.goIdle();
            break;
          }
        }
      } while (this.pendingAdvance && !this.isDestroyed);
    } finally {
      this.isAdvancing = false;
    }
  }

  private async playNext(): Promise<PlayResult> {
    if (this.isDestroyed) return 'idle';
    this.cancelInactivityTimer();

    if (this.repeatMode === RepeatMode.TRACK && this.current) {
      // Keep current track for replay
    } else {
      if (this.repeatMode === RepeatMode.QUEUE && this.current) {
        this.tracks.push(this.current);
      }

      if (this.current) this.previous = this.current;

      if (this.tracks.length === 0) {
        if (this.autoplay) {
          const added = await this.resolveAutoplay();
          if (!added || this.isDestroyed) {
            await this.goIdle();
            return 'idle';
          }
        } else {
          await this.goIdle();
          return 'idle';
        }
      }

      this.current = this.tracks.shift() ?? null;
    }

    if (!this.current || this.isDestroyed) {
      await this.goIdle();
      return 'idle';
    }

    this.addToHistory(this.current.identifier);

    try {
      this.state = PlayerState.PLAYING;
      await this.player.playTrack({
        track: { encoded: this.current.encoded },
      });
      return 'playing';
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      log.error(`Failed to play track in guild ${this.guildId}:`, err.message);
      this.lastErrorAt = Date.now();
      const shouldContinue = await this.handlePlaybackError(err);
      return shouldContinue ? 'error' : 'idle';
    }
  }

  private async goIdle(): Promise<void> {
    if (this.isDestroyed) return;
    this.stopStuckWatchdog();
    this.current = null;
    this.state = PlayerState.IDLE;
    await this.cleanupNowPlayingMessage();
    this.startInactivityTimer();
  }

  private async handlePlaybackError(error: Error): Promise<boolean> {
    if (this.isDestroyed) return false;

    const isIpDiscoveryFailure = /ip discovery|udp traffic/i.test(error.message);

    await this.sendChannelEmbed(
      createErrorEmbed(
        isIpDiscoveryFailure
          ? 'Voice connection timed out (UDP traffic blocked on the audio host).'
          : 'Could not play that track — skipping to the next one.'
      )
    );

    if (isIpDiscoveryFailure) {
      await this.goIdle();
      return false;
    }

    return true;
  }

  public async skip(): Promise<CompactTrack | null> {
    if (this.isDestroyed) return null;

    const skipped = this.current;
    if (!skipped) return null;

    this.previous = skipped;
    this.current = null;

    if (this.tracks.length === 0 && !this.autoplay) {
      await this.player.stopTrack().catch(() => null);
      await this.goIdle();
      return skipped;
    }

    await this.play();
    return skipped;
  }

  public async skipTo(position: number): Promise<CompactTrack | null> {
    if (this.isDestroyed || position < 1 || position > this.tracks.length) return null;

    if (this.current) this.previous = this.current;
    this.tracks.splice(0, position - 1);
    const target = this.tracks[0] ?? null;
    this.current = null;

    await this.play();
    return target;
  }

  public async playPrevious(): Promise<CompactTrack | null> {
    if (this.isDestroyed || !this.previous) return null;

    const prev = this.previous;
    if (this.current) {
      this.tracks.unshift(this.current);
    }
    this.tracks.unshift(prev);
    this.current = null;
    this.previous = null;

    await this.play();
    return prev;
  }

  public removeAt(position: number): CompactTrack | null {
    if (position < 1 || position > this.tracks.length) return null;
    const [removed] = this.tracks.splice(position - 1, 1);
    return removed ?? null;
  }

  public clearUpcoming(): number {
    const count = this.tracks.length;
    this.tracks = [];
    return count;
  }

  public async seek(positionMs: number): Promise<boolean> {
    if (this.isDestroyed || !this.current || this.current.isStream) return false;
    const clamped = Math.max(0, Math.min(positionMs, this.current.length));
    await this.player.seekTo(clamped);
    return true;
  }

  public async stop(): Promise<void> {
    if (this.isDestroyed) return;
    this.tracks = [];
    this.current = null;
    this.previous = null;
    this.state = PlayerState.IDLE;

    await this.client.queueManager.destroy(this.guildId, 'Stopped');
  }

  public async setPause(paused: boolean): Promise<void> {
    if (this.isDestroyed) return;
    await this.player.setPaused(paused);
    this.state = paused ? PlayerState.PAUSED : PlayerState.PLAYING;
  }

  public async setVolume(volume: number): Promise<number> {
    if (this.isDestroyed) return this.volume;
    const clamped = Math.max(1, Math.min(100, Math.round(volume)));
    this.volume = clamped;
    await this.player.setGlobalVolume(clamped);
    return clamped;
  }

  public setRepeatMode(mode: RepeatMode): RepeatMode {
    this.repeatMode = mode;
    return this.repeatMode;
  }

  public shuffle(): boolean {
    if (this.tracks.length <= 1) return false;

    for (let i = this.tracks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.tracks[i], this.tracks[j]] = [this.tracks[j], this.tracks[i]];
    }

    return true;
  }

  private async resolveAutoplay(): Promise<boolean> {
    if (this.isProcessingAutoplay || this.isDestroyed) return false;

    const seedTrack = this.current || this.previous;
    if (!seedTrack) {
      log.warn(`Autoplay skipped in guild ${this.guildId}: no seed track.`);
      return false;
    }

    this.isProcessingAutoplay = true;
    try {
      const next = await this.client.autoplay.getNextTrack(
        this.guildId,
        seedTrack,
        this.history
      );
      if (next && !this.isDestroyed) {
        this.tracks.push(next);
        return true;
      }
      return false;
    } catch (err) {
      log.warn(`Autoplay failed in guild ${this.guildId}:`, err instanceof Error ? err.message : err);
      return false;
    } finally {
      this.isProcessingAutoplay = false;
    }
  }

  // --- Player Lifecycle Handlers ---

  public onTrackStart(_data: any): void {
    if (this.isDestroyed || !this.current) return;
    this.state = PlayerState.PLAYING;
    this.cancelInactivityTimer();
    this.startStuckWatchdog();
    void this.sendNowPlayingMessage();
  }

  /**
   * Watchdog for public Lavalink nodes that occasionally freeze without firing `end`.
   * Checks every 10s with conservative thresholds so slow updates or initial buffering
   * never falsely skip a playing song.
   */
  private startStuckWatchdog(): void {
    this.stopStuckWatchdog();
    this.lastWatchdogPos = -1;
    this.lastWatchdogTrack = this.current?.encoded ?? null;
    this.watchdogStaleTicks = 0;

    this.stuckWatchdog = setInterval(() => {
      if (
        this.isDestroyed ||
        this.isAdvancing ||
        !this.current ||
        this.player.paused ||
        this.current.isStream
      ) {
        this.watchdogStaleTicks = 0;
        return;
      }

      if (this.current.encoded !== this.lastWatchdogTrack) {
        this.lastWatchdogTrack = this.current.encoded;
        this.lastWatchdogPos = -1;
        this.watchdogStaleTicks = 0;
        return;
      }

      const pos = this.player.position ?? 0;
      const len = this.current.length;

      if (pos === this.lastWatchdogPos) {
        this.watchdogStaleTicks += 1;
      } else {
        this.lastWatchdogPos = pos;
        this.watchdogStaleTicks = 0;
      }

      const nearEnd = len > 0 && pos >= len - 3_000;
      // Near end: recover after ~20s (2 ticks). Mid-track: only recover after ~60s (6 ticks).
      if ((nearEnd && this.watchdogStaleTicks >= 2) || this.watchdogStaleTicks >= 6) {
        log.warn(
          `Watchdog advancing stuck track "${this.current.title}" in guild ${this.guildId} (${pos}/${len}ms).`
        );
        this.stopStuckWatchdog();
        void this.play();
      }
    }, 10_000);

    if (typeof this.stuckWatchdog.unref === 'function') {
      this.stuckWatchdog.unref();
    }
  }

  private stopStuckWatchdog(): void {
    if (this.stuckWatchdog) {
      clearInterval(this.stuckWatchdog);
      this.stuckWatchdog = null;
    }
    this.watchdogStaleTicks = 0;
    this.lastWatchdogPos = -1;
    this.lastWatchdogTrack = null;
  }

  public onTrackEnd(stopped: boolean, encoded?: string | null): void {
    if (this.isDestroyed) return;
    // Ignore stale end events from a previously skipped/replaced track.
    if (encoded && this.current && encoded !== this.current.encoded) return;
    this.stopStuckWatchdog();
    if (!stopped) {
      void this.play();
    }
  }

  public async onTrackError(error: Error, encoded?: string | null): Promise<void> {
    if (this.isDestroyed || !this.current) return;
    if (encoded && encoded !== this.current.encoded) return;
    if (Date.now() - this.lastErrorAt < ERROR_DEDUPE_WINDOW_MS) return;

    this.lastErrorAt = Date.now();
    this.stopStuckWatchdog();
    const shouldContinue = await this.handlePlaybackError(error);
    if (shouldContinue) {
      await this.play();
    }
  }

  public async onTrackStuck(thresholdMs: number, encoded?: string | null): Promise<void> {
    if (this.isDestroyed) return;
    if (encoded && this.current && encoded !== this.current.encoded) return;

    this.stopStuckWatchdog();
    log.warn(`Track stuck for ${thresholdMs}ms in guild ${this.guildId}.`);
    await this.sendChannelEmbed(createInfoEmbed('Track got stuck — skipping to the next one.'));
    await this.play();
  }

  public onVoiceClosed(code: number, reason: string, byRemote: boolean): void {
    if (code === 4014) return;
    log.warn(
      `Voice closed in guild ${this.guildId} (code=${code}, reason="${reason}", remote=${byRemote})`
    );
  }

  // --- Timers ---

  public startInactivityTimer(): void {
    this.cancelInactivityTimer();
    const timeoutMs = this.client.config.inactivityTimeoutSeconds * 1000;

    this.inactivityTimeout = setTimeout(() => {
      if (this.isDestroyed) return;
      void this.sendChannelEmbed(createInfoEmbed('Left voice channel due to inactivity.'));
      void this.client.queueManager.destroy(this.guildId, 'Inactivity timeout');
    }, timeoutMs);
    if (typeof this.inactivityTimeout.unref === 'function') {
      this.inactivityTimeout.unref();
    }
  }

  public cancelInactivityTimer(): void {
    if (this.inactivityTimeout) {
      clearTimeout(this.inactivityTimeout);
      this.inactivityTimeout = null;
    }
  }

  public startEmptyChannelCountdown(): void {
    if (this.emptyChannelTimeout || this.isDestroyed) return;
    const timeoutMs = this.client.config.emptyChannelTimeoutSeconds * 1000;

    this.emptyChannelTimeout = setTimeout(() => {
      if (this.isDestroyed) return;
      void this.sendChannelEmbed(createInfoEmbed('Voice channel is empty — disconnecting.'));
      void this.client.queueManager.destroy(this.guildId, 'Voice channel empty');
    }, timeoutMs);
    if (typeof this.emptyChannelTimeout.unref === 'function') {
      this.emptyChannelTimeout.unref();
    }
  }

  public cancelEmptyChannelCountdown(): void {
    if (this.emptyChannelTimeout) {
      clearTimeout(this.emptyChannelTimeout);
      this.emptyChannelTimeout = null;
    }
  }

  // --- Minimal Jockie-style Now Playing Message (NO buttons, serialized) ---

  private async getTextChannel(): Promise<GuildTextBasedChannel | null> {
    const cached = this.client.channels.cache.get(this.textChannelId);
    if (cached && cached.isTextBased() && !cached.isDMBased()) {
      return cached as GuildTextBasedChannel;
    }
    try {
      const fetched = await this.client.channels.fetch(this.textChannelId);
      if (fetched && fetched.isTextBased() && !fetched.isDMBased()) {
        return fetched as GuildTextBasedChannel;
      }
    } catch {
      // Channel missing or inaccessible
    }
    return null;
  }

  public sendNowPlayingMessage(): Promise<void> {
    // Serialize sends so rapid skips never strand duplicate Now Playing embeds,
    // while deleting the previous message in parallel to avoid waiting on REST delete.
    this.npSendChain = this.npSendChain
      .then(async () => {
        if (!this.current || this.isDestroyed) return;
        const oldMsg = this.nowPlayingMessage;
        this.nowPlayingMessage = null;
        if (oldMsg) {
          void oldMsg.delete().catch(() => null);
        }

        const channel = await this.getTextChannel();
        if (!channel || !this.current || this.isDestroyed) return;

        try {
          this.nowPlayingMessage = await channel.send({
            embeds: [
              createNowPlayingEmbed(
                this.current,
                this.tracks.length,
                this.repeatMode,
                this.autoplay,
                this.volume,
                this.player.paused
              ),
            ],
          });
        } catch (err) {
          log.warn('Failed to send Now Playing message:', err);
        }
      })
      .catch(() => undefined);

    return this.npSendChain;
  }

  private async cleanupNowPlayingMessage(): Promise<void> {
    const msg = this.nowPlayingMessage;
    this.nowPlayingMessage = null;
    if (!msg) return;
    await msg.delete().catch(() => null);
  }

  private async sendChannelEmbed(embed: EmbedBuilder): Promise<void> {
    if (this.isDestroyed) return;
    const channel = await this.getTextChannel();
    if (!channel) return;

    try {
      const message = await channel.send({ embeds: [embed] });
      scheduleMessageCleanup(message, TRANSIENT_NOTICE_TTL_MS);
    } catch {
      // Ignore send errors
    }
  }

  public async destroy(): Promise<void> {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    this.cancelInactivityTimer();
    this.cancelEmptyChannelCountdown();
    this.stopStuckWatchdog();
    this.controller.unbindEvents();

    await this.cleanupNowPlayingMessage();

    this.tracks = [];
    this.history.clear();
    this.client.autoplay.clearGuild(this.guildId);
    this.current = null;
    this.previous = null;
    this.state = PlayerState.DESTROYED;

    await this.player.stopTrack().catch(() => null);
    await this.player.destroy().catch(() => null);
  }
}
