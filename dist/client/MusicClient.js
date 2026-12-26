"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MusicClient = void 0;
/**
 * MusicClient — Built by Ranvir (https://ranvirpardeshi.vercel.app)
 */
const discord_js_1 = require("discord.js");
const config_1 = require("../config/config");
const LavalinkManager_1 = require("./LavalinkManager");
const TrackResolver_1 = require("../engines/TrackResolver");
const AutoplayEngine_1 = require("../engines/AutoplayEngine");
const QueueManager_1 = require("../structures/QueueManager");
const CommandHandler_1 = require("../structures/CommandHandler");
const CommandSync_1 = require("../structures/CommandSync");
const commands_1 = require("../commands");
const events_1 = require("../events");
const logger_1 = require("../utils/logger");
const log = (0, logger_1.createLogger)('Client');
class MusicClient extends discord_js_1.Client {
    config;
    lavalink;
    resolver;
    autoplay;
    queueManager;
    commandHandler;
    constructor(customConfig) {
        super({
            intents: [
                discord_js_1.GatewayIntentBits.Guilds,
                discord_js_1.GatewayIntentBits.GuildVoiceStates,
            ],
            allowedMentions: {
                parse: ['users'],
                repliedUser: false,
            },
        });
        this.config = {
            ...config_1.config,
            ...customConfig,
            nodes: customConfig?.nodes ?? config_1.config.nodes,
            ownerIds: customConfig?.ownerIds ?? config_1.config.ownerIds,
            fallbackEngines: customConfig?.fallbackEngines ?? config_1.config.fallbackEngines,
        };
        this.lavalink = new LavalinkManager_1.LavalinkManager(this);
        this.resolver = new TrackResolver_1.TrackResolver(this.lavalink, this.config);
        this.autoplay = new AutoplayEngine_1.AutoplayEngine(this.lavalink, this.config);
        this.queueManager = new QueueManager_1.QueueManager(this);
        this.commandHandler = new CommandHandler_1.CommandHandler(this);
    }
    async start() {
        (0, config_1.validateConfig)(this.config);
        (0, events_1.registerEvents)(this);
        for (const command of commands_1.allCommands) {
            this.commandHandler.register(command);
        }
        if (this.config.autoSyncCommands) {
            try {
                await (0, CommandSync_1.syncApplicationCommands)(commands_1.allCommands, {
                    token: this.config.token,
                    clientId: this.config.clientId,
                    guildId: this.config.guildId,
                });
            }
            catch (err) {
                log.error('Startup slash command sync failed (continuing boot):', err);
            }
        }
        this.lavalink.start();
        await this.login(this.config.token);
    }
}
exports.MusicClient = MusicClient;
//# sourceMappingURL=MusicClient.js.map