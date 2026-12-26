import type { MusicClient } from '../client/MusicClient';
import { createLogger } from '../utils/logger';

const log = createLogger('Error');

export function setupErrorHandling(client: MusicClient): void {
  client.on('error', (error) => {
    log.error('Discord client error:', error);
  });

  client.on('warn', (warning) => {
    log.warn('Discord client warning:', warning);
  });

  process.on('unhandledRejection', (reason) => {
    log.error('Unhandled Rejection:', reason);
  });

  process.on('uncaughtException', (error) => {
    log.error('Uncaught Exception:', error);
  });
}
