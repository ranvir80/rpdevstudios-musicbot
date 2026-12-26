"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
exports.validateConfig = validateConfig;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
const nodes_1 = require("./nodes");
const logger_1 = require("../utils/logger");
dotenv_1.default.config();
const log = (0, logger_1.createLogger)('Config');
const SEARCH_ENGINES = ['ytmsearch', 'ytsearch', 'scsearch', 'spsearch'];
function readEnv(key) {
    return (process.env[key] ?? '').trim();
}
function parseBoolEnv(key, fallback) {
    const value = readEnv(key).toLowerCase();
    if (!value)
        return fallback;
    return value === 'true' || value === '1' || value === 'yes';
}
function parseBoundedInt(value, fallback, min, max) {
    const parsed = Number.parseInt(value, 10);
    if (!Number.isFinite(parsed))
        return fallback;
    return Math.min(max, Math.max(min, parsed));
}
function parseSearchEngine(value, fallback = 'ytmsearch') {
    return SEARCH_ENGINES.includes(value) ? value : fallback;
}
function parseFallbackEngines(raw, primary) {
    const parsed = raw
        ? raw
            .split(',')
            .map((s) => s.trim())
            .filter((s) => SEARCH_ENGINES.includes(s))
        : ['ytmsearch', 'ytsearch', 'scsearch'];
    const unique = new Set([primary, ...parsed]);
    return Array.from(unique);
}
function parseIdList(raw) {
    return raw
        .split(',')
        .map((s) => s.trim())
        .filter((s) => /^\d{15,22}$/.test(s));
}
const defaultSearchEngine = parseSearchEngine(readEnv('DEFAULT_SEARCH_ENGINE'), 'ytmsearch');
exports.config = {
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
    nodes: (0, nodes_1.loadLavalinkNodes)(),
};
/**
 * Validates required configuration values before starting the client or syncing commands.
 */
function validateConfig(cfg = exports.config) {
    const missing = [];
    if (!cfg.token)
        missing.push('DISCORD_TOKEN');
    if (!cfg.clientId)
        missing.push('CLIENT_ID');
    if (missing.length > 0) {
        throw new Error(`Missing required environment variable(s): ${missing.join(', ')}`);
    }
    if (cfg.nodes.length === 0) {
        throw new Error('No Lavalink nodes are configured.');
    }
    if (cfg.defaultSearchEngine === 'spsearch') {
        log.warn('DEFAULT_SEARCH_ENGINE=spsearch requires the LavaSrc plugin on Lavalink. Spotify URLs work without LavaSrc via spotify-url-info.');
    }
    if (cfg.ytdlpCookiesPath) {
        const resolved = path_1.default.resolve(process.cwd(), cfg.ytdlpCookiesPath);
        try {
            const stat = fs_1.default.statSync(resolved);
            if (!stat.isFile() || stat.size === 0) {
                log.warn(`YTDLP_COOKIES_PATH "${cfg.ytdlpCookiesPath}" is empty or not a regular file; ignoring.`);
            }
        }
        catch {
            log.warn(`YTDLP_COOKIES_PATH "${cfg.ytdlpCookiesPath}" was not found; yt-dlp will run without cookies.`);
        }
    }
    for (const node of cfg.nodes) {
        if (node.auth === 'youshallnotpass') {
            log.warn(`Lavalink node "${node.name}" uses the default password. Set a strong password matching application.yml.`);
        }
    }
}
//# sourceMappingURL=config.js.map