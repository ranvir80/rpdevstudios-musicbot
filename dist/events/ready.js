"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.onReady = onReady;
const discord_js_1 = require("discord.js");
const branding_1 = require("../utils/branding");
const logger_1 = require("../utils/logger");
const log = (0, logger_1.createLogger)('Ready');
function onReady(client) {
    const tag = client.user?.tag ?? 'Unknown';
    const guilds = client.guilds.cache.size;
    const nodes = client.config.nodes.length;
    const engine = client.config.defaultSearchEngine;
    log.info((0, branding_1.formatStartupBanner)(tag, guilds, nodes, engine));
    client.user?.setPresence({
        activities: [{ name: '/play', type: discord_js_1.ActivityType.Listening }],
        status: 'online',
    });
}
//# sourceMappingURL=ready.js.map