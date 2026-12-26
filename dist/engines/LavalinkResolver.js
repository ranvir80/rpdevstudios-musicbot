"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LavalinkResolver = void 0;
const shoukaku_1 = require("shoukaku");
const types_1 = require("../types");
class LavalinkResolver {
    lavalink;
    constructor(lavalink) {
        this.lavalink = lavalink;
    }
    async resolve(query, engines, options) {
        const isUrl = /^https?:\/\//i.test(query);
        if (isUrl) {
            return this.resolveSingleIdentifier(query, 'lavalink:url', options);
        }
        let lastError;
        for (const engine of engines) {
            const result = await this.resolveSingleIdentifier(`${engine}:${query}`, `lavalink:${engine}`, options);
            if (result.kind !== 'empty' && result.kind !== 'error') {
                return result;
            }
            if (result.kind === 'error') {
                lastError = result.message;
            }
        }
        return lastError
            ? { kind: 'error', message: lastError }
            : { kind: 'empty' };
    }
    async resolveSingleIdentifier(identifier, engineLabel, options, resolveOpts) {
        const response = await this.lavalink.resolveIdentifier(identifier, resolveOpts?.timeoutMs, { requirePlayable: resolveOpts?.requirePlayable ?? true });
        if (!response || response.loadType === shoukaku_1.LoadType.EMPTY) {
            return { kind: 'empty' };
        }
        if (response.loadType === shoukaku_1.LoadType.ERROR) {
            return {
                kind: 'error',
                message: response.data?.message || 'Track failed to load on Lavalink.',
            };
        }
        const maxPlaylist = options.maxPlaylistTracks ?? 200;
        if (response.loadType === shoukaku_1.LoadType.PLAYLIST) {
            const tracks = (response.data.tracks ?? [])
                .slice(0, maxPlaylist)
                .map((t) => (0, types_1.toCompactTrack)(t, options.requesterId, options.requesterName));
            if (tracks.length === 0)
                return { kind: 'empty' };
            return {
                kind: 'playlist',
                tracks,
                playlistName: response.data.info?.name || 'Playlist',
                source: tracks[0]?.source ?? 'other',
                engineUsed: engineLabel,
            };
        }
        if (response.loadType === shoukaku_1.LoadType.TRACK) {
            const track = (0, types_1.toCompactTrack)(response.data, options.requesterId, options.requesterName);
            return {
                kind: 'track',
                tracks: [track],
                source: track.source ?? 'other',
                engineUsed: engineLabel,
            };
        }
        if (response.loadType === shoukaku_1.LoadType.SEARCH) {
            const rawTracks = response.data ?? [];
            if (rawTracks.length === 0)
                return { kind: 'empty' };
            const tracks = rawTracks
                .slice(0, 10)
                .map((t) => (0, types_1.toCompactTrack)(t, options.requesterId, options.requesterName));
            return {
                kind: 'search',
                tracks,
                source: tracks[0]?.source ?? 'other',
                engineUsed: engineLabel,
            };
        }
        return { kind: 'empty' };
    }
}
exports.LavalinkResolver = LavalinkResolver;
//# sourceMappingURL=LavalinkResolver.js.map