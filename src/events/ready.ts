import { ActivityType } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { formatStartupBanner } from '../utils/branding';
import { createLogger } from '../utils/logger';

const log = createLogger('Ready');

export function onReady(client: MusicClient): void {
  const tag = client.user?.tag ?? 'Unknown';
  const guilds = client.guilds.cache.size;
  const nodes = client.config.nodes.length;
  const engine = client.config.defaultSearchEngine;

  log.info(formatStartupBanner(tag, guilds, nodes, engine));

  client.user?.setPresence({
    activities: [{ name: '/play', type: ActivityType.Listening }],
    status: 'online',
  });
}
