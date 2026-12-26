"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.YtDlpResolver = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const youtube_dl_exec_1 = __importDefault(require("youtube-dl-exec"));
const logger_1 = require("../utils/logger");
const log = (0, logger_1.createLogger)('YtDlpEngine');
const YTDLP_TIMEOUT_MS = 10_000;
const YTDLP_SOCKET_TIMEOUT_SEC = 8;
function isReadableNonEmptyFile(filePath) {
    try {
        const stat = fs_1.default.statSync(filePath);
        if (!stat.isFile() || stat.size === 0)
            return false;
        fs_1.default.accessSync(filePath, fs_1.default.constants.R_OK);
        return true;
    }
    catch {
        return false;
    }
}
function isBinaryMissingError(err) {
    const code = err?.code;
    if (code === 'ENOENT')
        return true;
    const msg = err instanceof Error ? err.message : String(err);
    return /spawn\s+\S*yt-?dlp\S*\s+ENOENT|could not find (?:yt-dlp|youtube-dl)|no such file or directory.*yt-?dlp/i.test(msg);
}
function isCookieError(msg) {
    return /cookies?|netscape|does not look like a netscape/i.test(msg);
}
class YtDlpResolver {
    lavalinkResolver;
    enabled;
    configuredCookiesPath;
    disabledReason = null;
    warnedInvalidCookies = false;
    constructor(lavalinkResolver, enabled, configuredCookiesPath) {
        this.lavalinkResolver = lavalinkResolver;
        this.enabled = enabled;
        this.configuredCookiesPath = configuredCookiesPath;
    }
    resolveCookiesPath() {
        const candidates = [
            this.configuredCookiesPath ? path_1.default.resolve(process.cwd(), this.configuredCookiesPath) : '',
            path_1.default.resolve(process.cwd(), 'config', 'cookies.txt'),
        ].filter(Boolean);
        for (const filePath of candidates) {
            if (isReadableNonEmptyFile(filePath)) {
                return filePath;
            }
            if (this.configuredCookiesPath &&
                filePath === path_1.default.resolve(process.cwd(), this.configuredCookiesPath) &&
                !this.warnedInvalidCookies) {
                this.warnedInvalidCookies = true;
                log.warn(`Configured cookies file "${this.configuredCookiesPath}" is missing, empty, or unreadable.`);
            }
        }
        return undefined;
    }
    isAvailable() {
        return this.enabled && this.disabledReason === null;
    }
    hasCookies() {
        return this.resolveCookiesPath() !== undefined;
    }
    async runYtDlp(target, cookiesPath) {
        const raw = (await (0, youtube_dl_exec_1.default)(target, {
            dumpSingleJson: true,
            noWarnings: true,
            noCheckCertificates: true,
            skipDownload: true,
            flatPlaylist: true,
            preferFreeFormats: true,
            socketTimeout: YTDLP_SOCKET_TIMEOUT_SEC,
            ...(cookiesPath ? { cookies: cookiesPath } : {}),
        }, { timeout: YTDLP_TIMEOUT_MS }));
        return raw ?? null;
    }
    /**
     * Uses `youtube-dl-exec` as a resilient fallback to extract metadata (title, artist,
     * direct stream URL) when Lavalink cannot resolve a URL or search query.
     * Automatically attaches `YTDLP_COOKIES_PATH` (or `config/cookies.txt`) when present.
     */
    async resolve(query, searchEngines, options) {
        if (!this.isAvailable()) {
            return { kind: 'empty' };
        }
        const isUrl = /^https?:\/\//i.test(query);
        const target = isUrl ? query : `ytsearch1:${query}`;
        const cookiesPath = this.resolveCookiesPath();
        let raw = null;
        try {
            raw = await this.runYtDlp(target, cookiesPath);
        }
        catch (err) {
            if (isBinaryMissingError(err)) {
                this.disabledReason = 'yt-dlp binary is not installed';
                log.warn('youtube-dl-exec fallback disabled: yt-dlp binary not found. Run `npm rebuild youtube-dl-exec` or install `yt-dlp` globally.');
                return { kind: 'empty' };
            }
            const msg = err instanceof Error ? err.message : String(err);
            // If cookies are malformed/expired, log safely (never leak contents) and retry once without cookies.
            if (cookiesPath && isCookieError(msg)) {
                log.warn('youtube-dl-exec cookies error (check Netscape format / expiry). Retrying without cookies.');
                try {
                    raw = await this.runYtDlp(target, undefined);
                }
                catch (retryErr) {
                    log.warn(`youtube-dl-exec retry without cookies failed for "${query}": ${retryErr instanceof Error ? retryErr.message : String(retryErr)}`);
                    return { kind: 'empty' };
                }
            }
            else {
                log.warn(`youtube-dl-exec failed for "${query}": ${msg}`);
                return { kind: 'empty' };
            }
        }
        if (!raw)
            return { kind: 'empty' };
        const entries = Array.isArray(raw.entries) ? raw.entries.slice(0, 1) : [raw];
        const item = entries[0];
        if (!item || !item.title)
            return { kind: 'empty' };
        const author = item.uploader || item.channel || '';
        const searchHint = author ? `${author} - ${item.title}` : item.title;
        const directAudioUrl = item.url && /^https?:\/\//i.test(item.url) ? item.url : undefined;
        // Prefer playing via Lavalink direct HTTP/stream URL if available, else search match.
        if (directAudioUrl && isUrl) {
            try {
                const directRes = await this.lavalinkResolver.resolveSingleIdentifier(directAudioUrl, 'yt-dlp:direct', options);
                if (directRes.kind === 'track' && directRes.tracks[0]) {
                    const track = {
                        ...directRes.tracks[0],
                        title: item.title || directRes.tracks[0].title,
                        author: author || directRes.tracks[0].author,
                        artworkUrl: item.thumbnail || directRes.tracks[0].artworkUrl,
                        uri: item.webpage_url || query,
                        length: typeof item.duration === 'number'
                            ? Math.round(item.duration * 1000)
                            : directRes.tracks[0].length,
                        isStream: Boolean(item.is_live || directRes.tracks[0].isStream),
                        source: 'ytdlp',
                    };
                    return {
                        kind: 'track',
                        tracks: [track],
                        source: 'ytdlp',
                        engineUsed: 'youtube-dl-exec',
                    };
                }
            }
            catch {
                // Fall through to Lavalink metadata search.
            }
        }
        // Fallback: match the extracted metadata on Lavalink search.
        const matched = await this.lavalinkResolver.resolve(searchHint, searchEngines, options);
        if (matched.kind === 'track' || matched.kind === 'search') {
            const first = matched.tracks[0];
            if (first) {
                return {
                    kind: 'track',
                    tracks: [{ ...first, source: 'ytdlp' }],
                    source: 'ytdlp',
                    engineUsed: 'youtube-dl-exec',
                };
            }
        }
        return { kind: 'empty' };
    }
}
exports.YtDlpResolver = YtDlpResolver;
//# sourceMappingURL=YtDlpResolver.js.map