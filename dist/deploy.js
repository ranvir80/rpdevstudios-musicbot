"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("./config/config");
const commands_1 = require("./commands");
const CommandSync_1 = require("./structures/CommandSync");
const logger_1 = require("./utils/logger");
const log = (0, logger_1.createLogger)('Deploy');
async function deploy() {
    const dryRun = process.argv.includes('--dry-run');
    try {
        (0, config_1.validateConfig)(config_1.config);
    }
    catch (error) {
        log.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
    }
    try {
        await (0, CommandSync_1.syncApplicationCommands)(commands_1.allCommands, {
            token: config_1.config.token,
            clientId: config_1.config.clientId,
            guildId: config_1.config.guildId,
            dryRun,
        });
    }
    catch (error) {
        log.error('Failed to sync application commands:', error);
        process.exit(1);
    }
}
void deploy();
//# sourceMappingURL=deploy.js.map