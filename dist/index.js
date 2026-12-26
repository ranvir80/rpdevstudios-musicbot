"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * MusicBot Entry Point — Built by Ranvir (https://ranvirpardeshi.vercel.app)
 */
const MusicClient_1 = require("./client/MusicClient");
const logger_1 = require("./utils/logger");
const log = (0, logger_1.createLogger)('Shutdown');
const client = new MusicClient_1.MusicClient();
async function handleShutdown(signal) {
    log.info(`Received ${signal}. Cleaning up sessions and disconnecting...`);
    try {
        await client.queueManager.destroyAll();
        client.resolver.clearCache();
        client.lavalink.destroy();
        client.destroy();
        log.info('Shutdown complete.');
        process.exit(0);
    }
    catch (error) {
        log.error('Error during graceful shutdown:', error);
        process.exit(1);
    }
}
process.on('SIGINT', () => void handleShutdown('SIGINT'));
process.on('SIGTERM', () => void handleShutdown('SIGTERM'));
void client.start().catch((error) => {
    log.error('Fatal startup error:', error);
    process.exit(1);
});
//# sourceMappingURL=index.js.map