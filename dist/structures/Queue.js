"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Queue = void 0;
const types_1 = require("../types");
const PlayerController_1 = require("./PlayerController");
const embed_1 = require("../utils/embed");
const cleanup_1 = require("../utils/cleanup");
const logger_1 = require("../utils/logger");
const log = (0, logger_1.createLogger)('Queue');
const TRANSIENT_NOTICE_TTL_MS = 12_000;
const ERROR_DEDUPE_WINDOW_MS = 500;
const MAX_CONSECUTIVE_FAILURES = 8;
class Queue {
    guildId;
    textChannelId;
    voiceChannelId;
    player;
    client;
    tracks = [];
    current = null;
    previous = null;
    state = types_1.PlayerState.IDLE;
    repeatMode = types_1.RepeatMode.OFF;
    autoplay = false;
    volume = 100;
    history = new Set();
    static MAX_HISTORY_SIZE = 50;
    controller;
    nowPlayingMessage = null;
    npSendChain = Promise.resolve();
    inactivityTimeout = null;
    emptyChannelTimeout = null;
    stuckWatchdog = null;
    lastWatchdogPos = -1;
    lastWatchdogTrack = null;
    watchdogStaleTicks = 0;
    isDestroyed = false;
    isAdvancing = false;
    pendingAdvance = false;
    isProcessingAutoplay = false;
    lastErrorAt = 0;
    constructor(options) {
        this.guildId = options.guildId;
        this.textChannelId = options.textChannelId;
        this.voiceChannelId = options.voiceChannelId;
        this.player = options.player;
        this.client = options.client;
        this.volume = this.client.config.defaultVolume;
        void this.player.setGlobalVolume(this.volume).catch(() => null);
        this.controller = new PlayerController_1.PlayerController(this, this.player);
    }
    addToHistory(identifier) {
        if (!identifier)
            return;
        this.history.delete(identifier);
        this.history.add(identifier);
        if (this.history.size > Queue.MAX_HISTORY_SIZE) {
            const oldest = this.history.values().next().value;
            if (oldest)
                this.history.delete(oldest);
        }
    }
    /**
     * Enqueues tracks subject to MAX_QUEUE_SIZE. Returns `{ added, position, startedImmediately }`.
     */
    enqueue(input, playImmediately = true) {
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
    async play() {
        if (this.isDestroyed)
            return;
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
                    if (result !== 'error')
                        break;
                    consecutiveFailures += 1;
                    if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
                        log.warn(`Too many consecutive failures (${consecutiveFailures}) in guild ${this.guildId}; going idle.`);
                        await this.goIdle();
                        break;
                    }
                }
            } while (this.pendingAdvance && !this.isDestroyed);
        }
        finally {
            this.isAdvancing = false;
        }
    }
    async playNext() {
        if (this.isDestroyed)
            return 'idle';
        this.cancelInactivityTimer();
        if (this.repeatMode === types_1.RepeatMode.TRACK && this.current) {
            // Keep current track for replay
        }
        else {
            if (this.repeatMode === types_1.RepeatMode.QUEUE && this.current) {
                this.tracks.push(this.current);
            }
            if (this.current)
                this.previous = this.current;
            if (this.tracks.length === 0) {
                if (this.autoplay) {
                    const added = await this.resolveAutoplay();
                    if (!added || this.isDestroyed) {
                        await this.goIdle();
                        return 'idle';
                    }
                }
                else {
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
            this.state = types_1.PlayerState.PLAYING;
            await this.player.playTrack({
                track: { encoded: this.current.encoded },
            });
            return 'playing';
        }
        catch (error) {
            const err = error instanceof Error ? error : new Error(String(error));
            log.error(`Failed to play track in guild ${this.guildId}:`, err.message);
            this.lastErrorAt = Date.now();
            const shouldContinue = await this.handlePlaybackError(err);
            return shouldContinue ? 'error' : 'idle';
        }
    }
    async goIdle() {
        if (this.isDestroyed)
            return;
        this.stopStuckWatchdog();
        this.current = null;
        this.state = types_1.PlayerState.IDLE;
        await this.cleanupNowPlayingMessage();
        this.startInactivityTimer();
    }
    async handlePlaybackError(error) {
        if (this.isDestroyed)
            return false;
        const isIpDiscoveryFailure = /ip discovery|udp traffic/i.test(error.message);
        await this.sendChannelEmbed((0, embed_1.createErrorEmbed)(isIpDiscoveryFailure
            ? 'Voice connection timed out (UDP traffic blocked on the audio host).'
            : 'Could not play that track — skipping to the next one.'));
        if (isIpDiscoveryFailure) {
            await this.goIdle();
            return false;
        }
        return true;
    }
    async skip() {
        if (this.isDestroyed)
            return null;
        const skipped = this.current;
        if (!skipped)
            return null;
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
    async skipTo(position) {
        if (this.isDestroyed || position < 1 || position > this.tracks.length)
            return null;
        if (this.current)
            this.previous = this.current;
        this.tracks.splice(0, position - 1);
        const target = this.tracks[0] ?? null;
        this.current = null;
        await this.play();
        return target;
    }
    async playPrevious() {
        if (this.isDestroyed || !this.previous)
            return null;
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
    removeAt(position) {
        if (position < 1 || position > this.tracks.length)
            return null;
        const [removed] = this.tracks.splice(position - 1, 1);
        return removed ?? null;
    }
    clearUpcoming() {
        const count = this.tracks.length;
        this.tracks = [];
        return count;
    }
    async seek(positionMs) {
        if (this.isDestroyed || !this.current || this.current.isStream)
            return false;
        const clamped = Math.max(0, Math.min(positionMs, this.current.length));
        await this.player.seekTo(clamped);
        return true;
    }
    async stop() {
        if (this.isDestroyed)
            return;
        this.tracks = [];
        this.current = null;
        this.previous = null;
        this.state = types_1.PlayerState.IDLE;
        await this.client.queueManager.destroy(this.guildId, 'Stopped');
    }
    async setPause(paused) {
        if (this.isDestroyed)
            return;
        await this.player.setPaused(paused);
        this.state = paused ? types_1.PlayerState.PAUSED : types_1.PlayerState.PLAYING;
    }
    async setVolume(volume) {
        if (this.isDestroyed)
            return this.volume;
        const clamped = Math.max(1, Math.min(100, Math.round(volume)));
        this.volume = clamped;
        await this.player.setGlobalVolume(clamped);
        return clamped;
    }
    setRepeatMode(mode) {
        this.repeatMode = mode;
        return this.repeatMode;
    }
    shuffle() {
        if (this.tracks.length <= 1)
            return false;
        for (let i = this.tracks.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.tracks[i], this.tracks[j]] = [this.tracks[j], this.tracks[i]];
        }
        return true;
    }
    async resolveAutoplay() {
        if (this.isProcessingAutoplay || this.isDestroyed)
            return false;
        const seedTrack = this.current || this.previous;
        if (!seedTrack) {
            log.warn(`Autoplay skipped in guild ${this.guildId}: no seed track.`);
            return false;
        }
        this.isProcessingAutoplay = true;
        try {
            const next = await this.client.autoplay.getNextTrack(this.guildId, seedTrack, this.history);
            if (next && !this.isDestroyed) {
                this.tracks.push(next);
                return true;
            }
            return false;
        }
        catch (err) {
            log.warn(`Autoplay failed in guild ${this.guildId}:`, err instanceof Error ? err.message : err);
            return false;
        }
        finally {
            this.isProcessingAutoplay = false;
        }
    }
    // --- Player Lifecycle Handlers ---
    onTrackStart(_data) {
        if (this.isDestroyed || !this.current)
            return;
        this.state = types_1.PlayerState.PLAYING;
        this.cancelInactivityTimer();
        this.startStuckWatchdog();
        void this.sendNowPlayingMessage();
    }
    /**
     * Watchdog for public Lavalink nodes that occasionally freeze without firing `end`.
     * Checks every 10s with conservative thresholds so slow updates or initial buffering
     * never falsely skip a playing song.
     */
    startStuckWatchdog() {
        this.stopStuckWatchdog();
        this.lastWatchdogPos = -1;
        this.lastWatchdogTrack = this.current?.encoded ?? null;
        this.watchdogStaleTicks = 0;
        this.stuckWatchdog = setInterval(() => {
            if (this.isDestroyed ||
                this.isAdvancing ||
                !this.current ||
                this.player.paused ||
                this.current.isStream) {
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
            }
            else {
                this.lastWatchdogPos = pos;
                this.watchdogStaleTicks = 0;
            }
            const nearEnd = len > 0 && pos >= len - 3_000;
            // Near end: recover after ~20s (2 ticks). Mid-track: only recover after ~60s (6 ticks).
            if ((nearEnd && this.watchdogStaleTicks >= 2) || this.watchdogStaleTicks >= 6) {
                log.warn(`Watchdog advancing stuck track "${this.current.title}" in guild ${this.guildId} (${pos}/${len}ms).`);
                this.stopStuckWatchdog();
                void this.play();
            }
        }, 10_000);
        if (typeof this.stuckWatchdog.unref === 'function') {
            this.stuckWatchdog.unref();
        }
    }
    stopStuckWatchdog() {
        if (this.stuckWatchdog) {
            clearInterval(this.stuckWatchdog);
            this.stuckWatchdog = null;
        }
        this.watchdogStaleTicks = 0;
        this.lastWatchdogPos = -1;
        this.lastWatchdogTrack = null;
    }
    onTrackEnd(stopped, encoded) {
        if (this.isDestroyed)
            return;
        // Ignore stale end events from a previously skipped/replaced track.
        if (encoded && this.current && encoded !== this.current.encoded)
            return;
        this.stopStuckWatchdog();
        if (!stopped) {
            void this.play();
        }
    }
    async onTrackError(error, encoded) {
        if (this.isDestroyed || !this.current)
            return;
        if (encoded && encoded !== this.current.encoded)
            return;
        if (Date.now() - this.lastErrorAt < ERROR_DEDUPE_WINDOW_MS)
            return;
        this.lastErrorAt = Date.now();
        this.stopStuckWatchdog();
        const shouldContinue = await this.handlePlaybackError(error);
        if (shouldContinue) {
            await this.play();
        }
    }
    async onTrackStuck(thresholdMs, encoded) {
        if (this.isDestroyed)
            return;
        if (encoded && this.current && encoded !== this.current.encoded)
            return;
        this.stopStuckWatchdog();
        log.warn(`Track stuck for ${thresholdMs}ms in guild ${this.guildId}.`);
        await this.sendChannelEmbed((0, embed_1.createInfoEmbed)('Track got stuck — skipping to the next one.'));
        await this.play();
    }
    onVoiceClosed(code, reason, byRemote) {
        if (code === 4014)
            return;
        log.warn(`Voice closed in guild ${this.guildId} (code=${code}, reason="${reason}", remote=${byRemote})`);
    }
    // --- Timers ---
    startInactivityTimer() {
        this.cancelInactivityTimer();
        const timeoutMs = this.client.config.inactivityTimeoutSeconds * 1000;
        this.inactivityTimeout = setTimeout(() => {
            if (this.isDestroyed)
                return;
            void this.sendChannelEmbed((0, embed_1.createInfoEmbed)('Left voice channel due to inactivity.'));
            void this.client.queueManager.destroy(this.guildId, 'Inactivity timeout');
        }, timeoutMs);
        if (typeof this.inactivityTimeout.unref === 'function') {
            this.inactivityTimeout.unref();
        }
    }
    cancelInactivityTimer() {
        if (this.inactivityTimeout) {
            clearTimeout(this.inactivityTimeout);
            this.inactivityTimeout = null;
        }
    }
    startEmptyChannelCountdown() {
        if (this.emptyChannelTimeout || this.isDestroyed)
            return;
        const timeoutMs = this.client.config.emptyChannelTimeoutSeconds * 1000;
        this.emptyChannelTimeout = setTimeout(() => {
            if (this.isDestroyed)
                return;
            void this.sendChannelEmbed((0, embed_1.createInfoEmbed)('Voice channel is empty — disconnecting.'));
            void this.client.queueManager.destroy(this.guildId, 'Voice channel empty');
        }, timeoutMs);
        if (typeof this.emptyChannelTimeout.unref === 'function') {
            this.emptyChannelTimeout.unref();
        }
    }
    cancelEmptyChannelCountdown() {
        if (this.emptyChannelTimeout) {
            clearTimeout(this.emptyChannelTimeout);
            this.emptyChannelTimeout = null;
        }
    }
    // --- Minimal Jockie-style Now Playing Message (NO buttons, serialized) ---
    async getTextChannel() {
        const cached = this.client.channels.cache.get(this.textChannelId);
        if (cached && cached.isTextBased() && !cached.isDMBased()) {
            return cached;
        }
        try {
            const fetched = await this.client.channels.fetch(this.textChannelId);
            if (fetched && fetched.isTextBased() && !fetched.isDMBased()) {
                return fetched;
            }
        }
        catch {
            // Channel missing or inaccessible
        }
        return null;
    }
    sendNowPlayingMessage() {
        // Serialize sends so rapid skips never strand duplicate Now Playing embeds,
        // while deleting the previous message in parallel to avoid waiting on REST delete.
        this.npSendChain = this.npSendChain
            .then(async () => {
            if (!this.current || this.isDestroyed)
                return;
            const oldMsg = this.nowPlayingMessage;
            this.nowPlayingMessage = null;
            if (oldMsg) {
                void oldMsg.delete().catch(() => null);
            }
            const channel = await this.getTextChannel();
            if (!channel || !this.current || this.isDestroyed)
                return;
            try {
                this.nowPlayingMessage = await channel.send({
                    embeds: [
                        (0, embed_1.createNowPlayingEmbed)(this.current, this.tracks.length, this.repeatMode, this.autoplay, this.volume, this.player.paused),
                    ],
                });
            }
            catch (err) {
                log.warn('Failed to send Now Playing message:', err);
            }
        })
            .catch(() => undefined);
        return this.npSendChain;
    }
    async cleanupNowPlayingMessage() {
        const msg = this.nowPlayingMessage;
        this.nowPlayingMessage = null;
        if (!msg)
            return;
        await msg.delete().catch(() => null);
    }
    async sendChannelEmbed(embed) {
        if (this.isDestroyed)
            return;
        const channel = await this.getTextChannel();
        if (!channel)
            return;
        try {
            const message = await channel.send({ embeds: [embed] });
            (0, cleanup_1.scheduleMessageCleanup)(message, TRANSIENT_NOTICE_TTL_MS);
        }
        catch {
            // Ignore send errors
        }
    }
    async destroy() {
        if (this.isDestroyed)
            return;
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
        this.state = types_1.PlayerState.DESTROYED;
        await this.player.stopTrack().catch(() => null);
        await this.player.destroy().catch(() => null);
    }
}
exports.Queue = Queue;
//# sourceMappingURL=Queue.js.map