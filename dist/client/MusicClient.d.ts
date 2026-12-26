/**
 * MusicClient — Built by Ranvir (https://ranvirpardeshi.vercel.app)
 */
import { Client } from 'discord.js';
import { BotConfig } from '../types';
import { LavalinkManager } from './LavalinkManager';
import { TrackResolver } from '../engines/TrackResolver';
import { AutoplayEngine } from '../engines/AutoplayEngine';
import { QueueManager } from '../structures/QueueManager';
import { CommandHandler } from '../structures/CommandHandler';
export declare class MusicClient extends Client {
    readonly config: BotConfig;
    readonly lavalink: LavalinkManager;
    readonly resolver: TrackResolver;
    readonly autoplay: AutoplayEngine;
    readonly queueManager: QueueManager;
    readonly commandHandler: CommandHandler;
    constructor(customConfig?: Partial<BotConfig>);
    start(): Promise<void>;
}
