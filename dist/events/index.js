"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerEvents = registerEvents;
const discord_js_1 = require("discord.js");
const ready_1 = require("./ready");
const interactionCreate_1 = require("./interactionCreate");
const voiceStateUpdate_1 = require("./voiceStateUpdate");
const error_1 = require("./error");
const logger_1 = require("../utils/logger");
const log = (0, logger_1.createLogger)('Events');
function registerEvents(client) {
    (0, error_1.setupErrorHandling)(client);
    client.once(discord_js_1.Events.ClientReady, () => {
        (0, ready_1.onReady)(client);
    });
    client.on(discord_js_1.Events.InteractionCreate, (interaction) => {
        void (0, interactionCreate_1.onInteractionCreate)(interaction, client);
    });
    client.on(discord_js_1.Events.VoiceStateUpdate, (oldState, newState) => {
        void (0, voiceStateUpdate_1.onVoiceStateUpdate)(oldState, newState, client);
    });
    // Clean up orphaned queues/players when the bot is removed from a guild.
    client.on(discord_js_1.Events.GuildDelete, (guild) => {
        if (!client.queueManager.has(guild.id))
            return;
        void client.queueManager.destroy(guild.id, 'Removed from guild').catch(() => null);
    });
    // Log (but do not tear down) transient guild outages.
    client.on(discord_js_1.Events.GuildUnavailable, (guild) => {
        log.warn(`Guild ${guild.id} is temporarily unavailable.`);
    });
}
//# sourceMappingURL=index.js.map