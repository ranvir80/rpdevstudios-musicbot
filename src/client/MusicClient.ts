/**
 * MusicClient — Built by Ranvir (https://ranvirpardeshi.vercel.app)
 */
import { Client, GatewayIntentBits } from 'discord.js';
import { BotConfig } from '../types';
import { config as defaultConfig, validateConfig } from '../config/config';
import { LavalinkManager } from './LavalinkManager';
import { TrackResolver } from '../engines/TrackResolver';
import { AutoplayEngine } from '../engines/AutoplayEngine';
import { QueueManager } from '../structures/QueueManager';
import { CommandHandler } from '../structures/CommandHandler';
import { syncApplicationCommands } from '../structures/CommandSync';
import { allCommands } from '../commands';
import { registerEvents } from '../events';
import { createLogger } from '../utils/logger';

const log = createLogger('Client');

export class MusicClient extends Client {
  public readonly config: BotConfig;
  public readonly lavalink: LavalinkManager;
  public readonly resolver: TrackResolver;
  public readonly autoplay: AutoplayEngine;
  public readonly queueManager: QueueManager;
  public readonly commandHandler: CommandHandler;

  constructor(customConfig?: Partial<BotConfig>) {
    super({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
      ],
      allowedMentions: {
        parse: ['users'],
        repliedUser: false,
      },
    });

    this.config = {
      ...defaultConfig,
      ...customConfig,
      nodes: customConfig?.nodes ?? defaultConfig.nodes,
      ownerIds: customConfig?.ownerIds ?? defaultConfig.ownerIds,
      fallbackEngines: customConfig?.fallbackEngines ?? defaultConfig.fallbackEngines,
    };

    this.lavalink = new LavalinkManager(this);
    this.resolver = new TrackResolver(this.lavalink, this.config);
    this.autoplay = new AutoplayEngine(this.lavalink, this.config);
    this.queueManager = new QueueManager(this);
    this.commandHandler = new CommandHandler(this);
  }

  public async start(): Promise<void> {
    validateConfig(this.config);

    registerEvents(this);

    for (const command of allCommands) {
      this.commandHandler.register(command);
    }

    if (this.config.autoSyncCommands) {
      try {
        await syncApplicationCommands(allCommands, {
          token: this.config.token,
          clientId: this.config.clientId,
          guildId: this.config.guildId,
        });
      } catch (err) {
        log.error('Startup slash command sync failed (continuing boot):', err);
      }
    }

    this.lavalink.start();
    await this.login(this.config.token);
  }
}
