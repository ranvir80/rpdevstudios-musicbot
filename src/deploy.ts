import { config, validateConfig } from './config/config';
import { allCommands } from './commands';
import { syncApplicationCommands } from './structures/CommandSync';
import { createLogger } from './utils/logger';

const log = createLogger('Deploy');

async function deploy(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');

  try {
    validateConfig(config);
  } catch (error) {
    log.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }

  try {
    await syncApplicationCommands(allCommands, {
      token: config.token,
      clientId: config.clientId,
      guildId: config.guildId,
      dryRun,
    });
  } catch (error) {
    log.error('Failed to sync application commands:', error);
    process.exit(1);
  }
}

void deploy();
