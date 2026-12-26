import { Collection } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Queue } from './Queue';
import { QueueOptions } from '../types';
export declare class QueueManager {
    readonly queues: Collection<string, Queue>;
    private readonly pendingCreates;
    private readonly client;
    constructor(client: MusicClient);
    get(guildId: string): Queue | undefined;
    has(guildId: string): boolean;
    getOrCreate(options: QueueOptions): Promise<Queue>;
    private createQueue;
    checkEmptyChannel(guildId: string, channelId: string): Promise<void>;
    destroy(guildId: string, reason?: string): Promise<void>;
    destroyAll(): Promise<void>;
    handleStageChannel(guildId: string, channelId: string): Promise<void>;
}
