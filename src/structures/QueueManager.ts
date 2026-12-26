import { Collection, StageChannel, VoiceBasedChannel } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Queue } from './Queue';
import { QueueOptions } from '../types';
import { createLogger } from '../utils/logger';

const log = createLogger('QueueManager');

export class QueueManager {
  public readonly queues: Collection<string, Queue> = new Collection();
  private readonly pendingCreates = new Map<string, Promise<Queue>>();
  private readonly client: MusicClient;

  constructor(client: MusicClient) {
    this.client = client;
  }

  public get(guildId: string): Queue | undefined {
    return this.queues.get(guildId);
  }

  public has(guildId: string): boolean {
    return this.queues.has(guildId);
  }

  public async getOrCreate(options: QueueOptions): Promise<Queue> {
    const existing = this.queues.get(options.guildId);
    if (existing) {
      if (options.textChannelId) existing.textChannelId = options.textChannelId;
      return existing;
    }

    // Serialize concurrent creation per guild so two simultaneous /play commands
    // never call joinVoiceChannel() twice and leak a player.
    const inFlight = this.pendingCreates.get(options.guildId);
    if (inFlight) {
      const queue = await inFlight;
      if (options.textChannelId) queue.textChannelId = options.textChannelId;
      return queue;
    }

    const createPromise = this.createQueue(options).finally(() => {
      this.pendingCreates.delete(options.guildId);
    });
    this.pendingCreates.set(options.guildId, createPromise);
    return createPromise;
  }

  private async createQueue(options: QueueOptions): Promise<Queue> {
    const guild =
      this.client.guilds.cache.get(options.guildId) ??
      (await this.client.guilds.fetch(options.guildId));
    const shardId = guild.shardId;

    const player = await this.client.lavalink.shoukaku.joinVoiceChannel({
      guildId: options.guildId,
      shardId,
      channelId: options.voiceChannelId,
      deaf: options.deafen ?? true,
    });

    const queue = new Queue({
      guildId: options.guildId,
      textChannelId: options.textChannelId,
      voiceChannelId: options.voiceChannelId,
      player,
      client: this.client,
    });

    this.queues.set(options.guildId, queue);

    void this.handleStageChannel(options.guildId, options.voiceChannelId);
    void this.checkEmptyChannel(options.guildId, options.voiceChannelId);

    return queue;
  }

  public async checkEmptyChannel(guildId: string, channelId: string): Promise<void> {
    const queue = this.queues.get(guildId);
    if (!queue) return;

    const cached = this.client.channels.cache.get(channelId);
    const channel = (
      cached?.isVoiceBased()
        ? cached
        : await this.client.channels.fetch(channelId).catch(() => null)
    ) as VoiceBasedChannel | null;

    if (!channel || !channel.isVoiceBased()) return;

    const humanMembers = channel.members.filter((m) => !m.user.bot);
    if (humanMembers.size === 0) {
      queue.startEmptyChannelCountdown();
    } else {
      queue.cancelEmptyChannelCountdown();
    }
  }

  public async destroy(guildId: string, reason?: string): Promise<void> {
    const queue = this.queues.get(guildId);
    if (!queue) return;

    if (reason) {
      log.info(`Destroying queue for guild ${guildId}: ${reason}`);
    }

    this.queues.delete(guildId);

    try {
      await queue.destroy();
    } catch (err) {
      log.error(`Error destroying queue for guild ${guildId}:`, err);
    }

    await this.client.lavalink.shoukaku.leaveVoiceChannel(guildId).catch(() => null);
  }

  public async destroyAll(): Promise<void> {
    const guildIds = Array.from(this.queues.keys());
    await Promise.allSettled(guildIds.map((id) => this.destroy(id, 'Bot shutdown')));
  }

  public async handleStageChannel(guildId: string, channelId: string): Promise<void> {
    try {
      const guild =
        this.client.guilds.cache.get(guildId) ??
        (await this.client.guilds.fetch(guildId));
      const channel =
        guild.channels.cache.get(channelId) ??
        (await guild.channels.fetch(channelId).catch(() => null));

      if (channel instanceof StageChannel) {
        const me = guild.members.me ?? (await guild.members.fetchMe());
        if (me.voice.suppress) {
          await me.voice.setSuppressed(false);
        }
      }
    } catch (err) {
      log.warn(`Could not update stage suppression for guild ${guildId}:`, err);
    }
  }
}
