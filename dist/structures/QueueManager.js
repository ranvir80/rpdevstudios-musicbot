"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QueueManager = void 0;
const discord_js_1 = require("discord.js");
const Queue_1 = require("./Queue");
const logger_1 = require("../utils/logger");
const log = (0, logger_1.createLogger)('QueueManager');
class QueueManager {
    queues = new discord_js_1.Collection();
    pendingCreates = new Map();
    client;
    constructor(client) {
        this.client = client;
    }
    get(guildId) {
        return this.queues.get(guildId);
    }
    has(guildId) {
        return this.queues.has(guildId);
    }
    async getOrCreate(options) {
        const existing = this.queues.get(options.guildId);
        if (existing) {
            if (options.textChannelId)
                existing.textChannelId = options.textChannelId;
            return existing;
        }
        // Serialize concurrent creation per guild so two simultaneous /play commands
        // never call joinVoiceChannel() twice and leak a player.
        const inFlight = this.pendingCreates.get(options.guildId);
        if (inFlight) {
            const queue = await inFlight;
            if (options.textChannelId)
                queue.textChannelId = options.textChannelId;
            return queue;
        }
        const createPromise = this.createQueue(options).finally(() => {
            this.pendingCreates.delete(options.guildId);
        });
        this.pendingCreates.set(options.guildId, createPromise);
        return createPromise;
    }
    async createQueue(options) {
        const guild = this.client.guilds.cache.get(options.guildId) ??
            (await this.client.guilds.fetch(options.guildId));
        const shardId = guild.shardId;
        const player = await this.client.lavalink.shoukaku.joinVoiceChannel({
            guildId: options.guildId,
            shardId,
            channelId: options.voiceChannelId,
            deaf: options.deafen ?? true,
        });
        const queue = new Queue_1.Queue({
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
    async checkEmptyChannel(guildId, channelId) {
        const queue = this.queues.get(guildId);
        if (!queue)
            return;
        const cached = this.client.channels.cache.get(channelId);
        const channel = (cached?.isVoiceBased()
            ? cached
            : await this.client.channels.fetch(channelId).catch(() => null));
        if (!channel || !channel.isVoiceBased())
            return;
        const humanMembers = channel.members.filter((m) => !m.user.bot);
        if (humanMembers.size === 0) {
            queue.startEmptyChannelCountdown();
        }
        else {
            queue.cancelEmptyChannelCountdown();
        }
    }
    async destroy(guildId, reason) {
        const queue = this.queues.get(guildId);
        if (!queue)
            return;
        if (reason) {
            log.info(`Destroying queue for guild ${guildId}: ${reason}`);
        }
        this.queues.delete(guildId);
        try {
            await queue.destroy();
        }
        catch (err) {
            log.error(`Error destroying queue for guild ${guildId}:`, err);
        }
        await this.client.lavalink.shoukaku.leaveVoiceChannel(guildId).catch(() => null);
    }
    async destroyAll() {
        const guildIds = Array.from(this.queues.keys());
        await Promise.allSettled(guildIds.map((id) => this.destroy(id, 'Bot shutdown')));
    }
    async handleStageChannel(guildId, channelId) {
        try {
            const guild = this.client.guilds.cache.get(guildId) ??
                (await this.client.guilds.fetch(guildId));
            const channel = guild.channels.cache.get(channelId) ??
                (await guild.channels.fetch(channelId).catch(() => null));
            if (channel instanceof discord_js_1.StageChannel) {
                const me = guild.members.me ?? (await guild.members.fetchMe());
                if (me.voice.suppress) {
                    await me.voice.setSuppressed(false);
                }
            }
        }
        catch (err) {
            log.warn(`Could not update stage suppression for guild ${guildId}:`, err);
        }
    }
}
exports.QueueManager = QueueManager;
//# sourceMappingURL=QueueManager.js.map