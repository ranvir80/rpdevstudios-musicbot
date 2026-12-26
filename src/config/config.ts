import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { BotConfig, SearchEngine } from '../types';
import { loadLavalinkNodes } from './nodes';
import { createLogger } from '../utils/logger';

dotenv.config();

const log = createLogger('Config');

const SEARCH_ENGINES: SearchEngine[] = ['ytmsearch', 'ytsearch', 'scsearch', 'spsearch'];

function readEnv(key: string): string {
  return (process.env[key] ?? '').trim();
}

function parseBoolEnv(key: string, fallback: boolean): boolean {
  const value = readEnv(key).toLowerCase();
  if (!value) return fallback;
  return value === 'true' || value === '1' || value === 'yes';
}

function parseBoundedInt(value: string, fallback: number, min: number, max: number): number {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function parseSearchEngine(value: string, fallback: SearchEngine = 'ytmsearch'): SearchEngine {
  return (SEARCH_ENGINES as string[]).includes(value) ? (value as SearchEngine) : fallback;
}

function parseFallbackEngines(raw: string, primary: SearchEngine): SearchEngine[] {
  const parsed = raw
    ? raw
        .split(',')
        .map((s) => s.trim())
        .filter((s): s is SearchEngine => (SEARCH_ENGINES as string[]).includes(s))
    : (['ytmsearch', 'ytsearch', 'scsearch'] as SearchEngine[]);

  const unique = new Set<SearchEngine>([primary, ...parsed]);
  return Array.from(unique);
}

function parseIdList(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^\d{15,22}$/.test(s));
}

const defaultSearchEngine = parseSearchEngine(readEnv('DEFAULT_SEARCH_ENGINE'), 'ytmsearch');

export const config: BotConfig = {
  token: readEnv('DISCORD_TOKEN'),
  clientId: readEnv('CLIENT_ID'),
  guildId: readEnv('GUILD_ID') || undefined,
  ownerIds: parseIdList(readEnv('OWNER_IDS')),
  defaultVolume: parseBoundedInt(readEnv('DEFAULT_VOLUME'), 100, 1, 100),
  defaultSearchEngine,
  fallbackEngines: parseFallbackEngines(readEnv('FALLBACK_SEARCH_ENGINES'), defaultSearchEngine),
  enableYtDlpFallback: parseBoolEnv('ENABLE_YTDLP_FALLBACK', true),
  ytdlpCookiesPath: readEnv('YTDLP_COOKIES_PATH') || undefined,
  inactivityTimeoutSeconds: parseBoundedInt(readEnv('INACTIVITY_TIMEOUT_SECONDS'), 60, 5, 3600),
  emptyChannelTimeoutSeconds: parseBoundedInt(readEnv('EMPTY_CHANNEL_TIMEOUT_SECONDS'), 60, 5, 3600),
  maxQueueSize: parseBoundedInt(readEnv('MAX_QUEUE_SIZE'), 500, 10, 5000),
  maxPlaylistTracks: parseBoundedInt(readEnv('MAX_PLAYLIST_TRACKS'), 200, 1, 1000),
  ephemeralReplies: parseBoolEnv('EPHEMERAL_REPLIES', false),
  autoSyncCommands: parseBoolEnv('AUTO_SYNC_COMMANDS', false),
  nodes: loadLavalinkNodes(),
};

/**
 * Validates required configuration values before starting the client or syncing commands.
 */
export function validateConfig(cfg: BotConfig = config): void {
  const missing: string[] = [];
  if (!cfg.token) missing.push('DISCORD_TOKEN');
  if (!cfg.clientId) missing.push('CLIENT_ID');

  if (missing.length > 0) {
    throw new Error(`Missing required environment variable(s): ${missing.join(', ')}`);
  }

  if (cfg.nodes.length === 0) {
    throw new Error('No Lavalink nodes are configured.');
  }

  if (cfg.defaultSearchEngine === 'spsearch') {
    log.warn(
      'DEFAULT_SEARCH_ENGINE=spsearch requires the LavaSrc plugin on Lavalink. Spotify URLs work without LavaSrc via spotify-url-info.'
    );
  }

  if (cfg.ytdlpCookiesPath) {
    const resolved = path.resolve(process.cwd(), cfg.ytdlpCookiesPath);
    try {
      const stat = fs.statSync(resolved);
      if (!stat.isFile() || stat.size === 0) {
        log.warn(`YTDLP_COOKIES_PATH "${cfg.ytdlpCookiesPath}" is empty or not a regular file; ignoring.`);
      }
    } catch {
      log.warn(`YTDLP_COOKIES_PATH "${cfg.ytdlpCookiesPath}" was not found; yt-dlp will run without cookies.`);
    }
  }

  for (const node of cfg.nodes) {
    if (node.auth === 'youshallnotpass') {
      log.warn(
        `Lavalink node "${node.name}" uses the default password. Set a strong password matching application.yml.`
      );
    }
  }
}
