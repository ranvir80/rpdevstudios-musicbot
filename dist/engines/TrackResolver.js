"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TrackResolver = void 0;
const LavalinkResolver_1 = require("./LavalinkResolver");
const SpotifyResolver_1 = require("./SpotifyResolver");
const YtDlpResolver_1 = require("./YtDlpResolver");
const logger_1 = require("../utils/logger");
const log = (0, logger_1.createLogger)('TrackResolver');
const CACHE_TTL_MS = 5 * 60 * 1000;
const AUTOCOMPLETE_TTL_MS = 60 * 1000;
const MAX_CACHE_ENTRIES = 100;
/**
 * Unified engine-level track resolver orchestrating:
 * 1. Spotify URLs -> `spotify-url-info` -> Lavalink matching
 * 2. Lavalink v4 multi-node resolution with configured fallback search engines
 * 3. `youtube-dl-exec` fallback when Lavalink returns empty/error
 */
class TrackResolver {
    config;
    lavalink;
    spotify;
    ytdlp;
    cache = new Map();
    autocompleteCache = new Map();
    constructor(lavalinkManager, config) {
        this.config = config;
        this.lavalink = new LavalinkResolver_1.LavalinkResolver(lavalinkManager);
        this.spotify = new SpotifyResolver_1.SpotifyResolver(this.lavalink);
        this.ytdlp = new YtDlpResolver_1.YtDlpResolver(this.lavalink, config.enableYtDlpFallback, config.ytdlpCookiesPath);
    }
    buildEngineOrder(override) {
        if (!override)
            return this.config.fallbackEngines;
        return Array.from(new Set([override, ...this.config.fallbackEngines]));
    }
    getCached(key, options) {
        const entry = this.cache.get(key);
        if (!entry)
            return null;
        if (Date.now() > entry.expiresAt) {
            this.cache.delete(key);
            return null;
        }
        // Re-tag requester so cached tracks credit the current user.
        const r = entry.result;
        if (r.kind !== 'track' && r.kind !== 'playlist' && r.kind !== 'search')
            return null;
        const tracks = r.tracks.map((t) => ({
            ...t,
            requesterId: options.requesterId,
            requesterName: options.requesterName,
        }));
        return { ...r, tracks };
    }
    setCached(key, result) {
        if (result.kind === 'empty' || result.kind === 'error')
            return;
        const now = Date.now();
        if (this.cache.size >= MAX_CACHE_ENTRIES) {
            for (const [k, v] of this.cache) {
                if (now > v.expiresAt)
                    this.cache.delete(k);
            }
        }
        if (this.cache.size >= MAX_CACHE_ENTRIES) {
            const oldestKey = this.cache.keys().next().value;
            if (oldestKey)
                this.cache.delete(oldestKey);
        }
        this.cache.set(key, {
            result,
            expiresAt: now + CACHE_TTL_MS,
        });
    }
    async resolve(rawQuery, options) {
        const query = rawQuery.trim();
        if (!query)
            return { kind: 'empty' };
        const engineOrder = this.buildEngineOrder(options.engine);
        const cacheKey = `${engineOrder[0]}::${query.toLowerCase()}`;
        const cached = this.getCached(cacheKey, options);
        if (cached) {
            log.debug(`Cache hit for "${query}"`);
            return cached;
        }
        const resolveOptions = {
            ...options,
            maxPlaylistTracks: options.maxPlaylistTracks ?? this.config.maxPlaylistTracks,
        };
        // 1. Spotify URLs: PRIMARY = direct Lavalink (LavaSrc / native plugin across all nodes).
        //    SECONDARY fallback = spotify-url-info metadata -> matched onto Lavalink search.
        if (this.spotify.isSpotifyUrl(query)) {
            try {
                const directRes = await this.lavalink.resolveSingleIdentifier(query, 'lavalink:spotify', resolveOptions, { requirePlayable: true, timeoutMs: 4_500 });
                if (directRes.kind === 'track' || directRes.kind === 'playlist' || directRes.kind === 'search') {
                    const tagged = {
                        ...directRes,
                        source: 'spotify',
                        tracks: directRes.tracks.map((t) => ({ ...t, source: 'spotify' })),
                    };
                    this.setCached(cacheKey, tagged);
                    log.debug(`Resolved Spotify URL directly via Lavalink (${tagged.kind}, ${tagged.tracks.length} track(s)).`);
                    return tagged;
                }
            }
            catch (err) {
                log.warn(`Direct Lavalink Spotify resolve error: ${err instanceof Error ? err.message : err}`);
            }
            // Secondary fallback: spotify-url-info (avoid re-trying spsearch when direct Lavalink just failed).
            log.info('Direct Lavalink Spotify resolve returned empty/error; falling back to spotify-url-info.');
            const nonSpEngines = engineOrder.filter((e) => e !== 'spsearch');
            const fallbackSearchEngines = nonSpEngines.length > 0 ? nonSpEngines : ['ytmsearch', 'ytsearch', 'scsearch'];
            const spResult = await this.spotify.resolve(query, fallbackSearchEngines, resolveOptions);
            if (spResult.kind !== 'empty' && spResult.kind !== 'error') {
                this.setCached(cacheKey, spResult);
            }
            return spResult;
        }
        // 2. Primary Lavalink multi-node resolution with fallback search engines.
        const lavalinkResult = await this.lavalink.resolve(query, engineOrder, resolveOptions);
        if (lavalinkResult.kind !== 'empty' && lavalinkResult.kind !== 'error') {
            this.setCached(cacheKey, lavalinkResult);
            return lavalinkResult;
        }
        // 3. youtube-dl-exec fallback when Lavalink fails or returns no matches.
        if (this.ytdlp.isAvailable()) {
            log.info(`Lavalink returned "${lavalinkResult.kind}" for "${query}". Trying youtube-dl-exec fallback...`);
            const ytdlpResult = await this.ytdlp.resolve(query, engineOrder, resolveOptions);
            if (ytdlpResult.kind !== 'empty' && ytdlpResult.kind !== 'error') {
                this.setCached(cacheKey, ytdlpResult);
                return ytdlpResult;
            }
        }
        return lavalinkResult;
    }
    /**
     * Fast autocomplete search (cached 60s, Lavalink only, single engine).
     */
    async autocomplete(query) {
        const trimmed = query.trim();
        if (trimmed.length < 2 || /^https?:\/\//i.test(trimmed))
            return [];
        const key = trimmed.toLowerCase();
        const now = Date.now();
        const cached = this.autocompleteCache.get(key);
        if (cached) {
            if (now < cached.expiresAt)
                return cached.tracks;
            this.autocompleteCache.delete(key);
        }
        try {
            const res = await this.lavalink.resolve(trimmed, [this.config.defaultSearchEngine], {
                requesterId: 'autocomplete',
            });
            const tracks = res.kind === 'search' || res.kind === 'track' ? res.tracks.slice(0, 8) : [];
            if (this.autocompleteCache.size >= MAX_CACHE_ENTRIES) {
                for (const [k, v] of this.autocompleteCache) {
                    if (now >= v.expiresAt)
                        this.autocompleteCache.delete(k);
                }
            }
            if (this.autocompleteCache.size >= MAX_CACHE_ENTRIES) {
                const oldest = this.autocompleteCache.keys().next().value;
                if (oldest)
                    this.autocompleteCache.delete(oldest);
            }
            this.autocompleteCache.set(key, { tracks, expiresAt: now + AUTOCOMPLETE_TTL_MS });
            return tracks;
        }
        catch {
            return [];
        }
    }
    clearCache() {
        this.cache.clear();
        this.autocompleteCache.clear();
    }
}
exports.TrackResolver = TrackResolver;
//# sourceMappingURL=TrackResolver.js.map