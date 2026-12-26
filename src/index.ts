/**
 * MusicBot Entry Point — Built by Ranvir (https://ranvirpardeshi.vercel.app)
 */
import { MusicClient } from './client/MusicClient';
import { createLogger } from './utils/logger';

const log = createLogger('Shutdown');
const client = new MusicClient();

async function handleShutdown(signal: string): Promise<void> {
  log.info(`Received ${signal}. Cleaning up sessions and disconnecting...`);

  try {
    await client.queueManager.destroyAll();
    client.resolver.clearCache();
    client.lavalink.destroy();
    client.destroy();
    log.info('Shutdown complete.');
    process.exit(0);
  } catch (error) {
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
