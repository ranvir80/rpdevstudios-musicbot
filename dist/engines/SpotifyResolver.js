"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SpotifyResolver = void 0;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const spotifyUrlInfoFactory = require('spotify-url-info');
const logger_1 = require("../utils/logger");
const log = (0, logger_1.createLogger)('SpotifyEngine');
const SPOTIFY_URL_REGEX = /^https?:\/\/(open\.)?spotify\.com\/(intl-[a-z]{2}\/)?(track|album|playlist|artist)\/[a-zA-Z0-9]+/i;
function createSpotifyApi() {
    return spotifyUrlInfoFactory(fetch);
}
function mapWithConcurrency(items, limit, fn) {
    const results = new Array(items.length);
    let nextIdx = 0;
    async function worker() {
        while (nextIdx < items.length) {
            const current = nextIdx++;
            results[current] = await fn(items[current]);
        }
    }
    const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
    return Promise.all(workers).then(() => results);
}
class SpotifyResolver {
    lavalinkResolver;
    api;
    constructor(lavalinkResolver) {
        this.lavalinkResolver = lavalinkResolver;
        this.api = createSpotifyApi();
    }
    isSpotifyUrl(query) {
        return SPOTIFY_URL_REGEX.test(query.trim());
    }
    extractArtist(raw) {
        if (typeof raw.artist === 'string' && raw.artist.trim())
            return raw.artist.trim();
        if (Array.isArray(raw.artists) && raw.artists.length > 0) {
            const names = raw.artists
                .map((a) => (typeof a === 'string' ? a : a?.name))
                .filter((n) => typeof n === 'string' && n.trim().length > 0);
            if (names.length > 0)
                return names.join(', ');
        }
        if (typeof raw.subtitle === 'string' && raw.subtitle.trim())
            return raw.subtitle.trim();
        return '';
    }
    extractTitle(raw) {
        return String(raw.name ?? raw.title ?? '').trim();
    }
    async resolve(url, searchEngines, options) {
        const cleanUrl = url.trim();
        const isSingleTrack = /\/track\//i.test(cleanUrl);
        const maxTracks = options.maxPlaylistTracks ?? 200;
        try {
            if (isSingleTrack) {
                const preview = await this.api.getPreview(cleanUrl);
                const title = this.extractTitle(preview);
                const artist = this.extractArtist(preview);
                if (!title) {
                    return { kind: 'empty' };
                }
                const searchQuery = artist ? `${artist} - ${title}` : title;
                const matched = await this.matchOnLavalink(searchQuery, searchEngines, options, cleanUrl);
                if (!matched) {
                    return {
                        kind: 'error',
                        message: `Found Spotify track "${searchQuery}", but no playable match was found.`,
                    };
                }
                return {
                    kind: 'track',
                    tracks: [matched],
                    source: 'spotify',
                    engineUsed: 'spotify-url-info',
                };
            }
            // Album / Playlist / Artist
            const [metaData, rawTracks] = await Promise.all([
                this.api.getData(cleanUrl).catch(() => ({})),
                this.api.getTracks(cleanUrl),
            ]);
            const entries = (rawTracks ?? [])
                .slice(0, maxTracks)
                .map((t) => ({
                title: this.extractTitle(t),
                artist: this.extractArtist(t),
                durationMs: typeof t.duration === 'number' ? t.duration : undefined,
                uri: typeof t.uri === 'string' ? t.uri : undefined,
            }))
                .filter((e) => e.title.length > 0);
            if (entries.length === 0) {
                return { kind: 'empty' };
            }
            const playlistName = String(metaData?.title ?? metaData?.name ?? 'Spotify Playlist').trim();
            // Match tracks against Lavalink in parallel (max 8, single primary engine for speed).
            // One failed track must never abort the whole playlist.
            const fastEngines = searchEngines.slice(0, 1);
            const matched = await mapWithConcurrency(entries, 8, async (entry) => {
                const q = entry.artist ? `${entry.artist} - ${entry.title}` : entry.title;
                try {
                    return await this.matchOnLavalink(q, fastEngines, options, undefined);
                }
                catch {
                    return null;
                }
            });
            const validTracks = matched.filter((t) => t !== null);
            if (validTracks.length === 0) {
                return {
                    kind: 'error',
                    message: 'Could not match any tracks from that Spotify link.',
                };
            }
            return {
                kind: 'playlist',
                tracks: validTracks,
                playlistName,
                source: 'spotify',
                engineUsed: 'spotify-url-info',
            };
        }
        catch (err) {
            log.warn(`spotify-url-info failed for ${cleanUrl}:`, err instanceof Error ? err.message : err);
            return {
                kind: 'error',
                message: 'Could not read metadata from that Spotify link.',
            };
        }
    }
    async matchOnLavalink(query, searchEngines, options, artworkHintUrl) {
        const res = await this.lavalinkResolver.resolve(query, searchEngines, options);
        if (res.kind !== 'track' && res.kind !== 'search')
            return null;
        const first = res.tracks[0];
        if (!first)
            return null;
        return {
            ...first,
            source: 'spotify',
            ...(artworkHintUrl && !first.uri ? { uri: artworkHintUrl } : {}),
        };
    }
}
exports.SpotifyResolver = SpotifyResolver;
//# sourceMappingURL=SpotifyResolver.js.map