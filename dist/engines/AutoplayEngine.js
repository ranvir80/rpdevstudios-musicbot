"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AutoplayEngine = void 0;
const shoukaku_1 = require("shoukaku");
const types_1 = require("../types");
const logger_1 = require("../utils/logger");
const log = (0, logger_1.createLogger)('Autoplay');
const YT_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
const MIN_DURATION_MS = 30_000;
const MAX_DURATION_MS = 12 * 60_000;
const MAX_BATCH_PER_GUILD = 25;
function cleanArtistName(author) {
    return author
        .replace(/\s*-\s*Topic$/i, '')
        .replace(/\b(VEVO|Official|Music|Records|Entertainment|Channel)\b/gi, '')
        .replace(/[|•()[\]]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}
function cleanTrackTitle(title) {
    return title
        .replace(/\(.*?(official|video|audio|lyric|lyrics|hd|4k|mv|remastered|feat\.?|ft\.?).*?\)/gi, '')
        .replace(/\[.*?(official|video|audio|lyric|lyrics|hd|4k|mv|remastered|feat\.?|ft\.?).*?\]/gi, '')
        .replace(/[|•]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}
function normalizeForDedupe(text) {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
function extractTracks(response) {
    if (!response)
        return [];
    if (response.loadType === shoukaku_1.LoadType.PLAYLIST)
        return response.data?.tracks ?? [];
    if (response.loadType === shoukaku_1.LoadType.SEARCH)
        return response.data ?? [];
    if (response.loadType === shoukaku_1.LoadType.TRACK)
        return response.data ? [response.data] : [];
    return [];
}
/**
 * Dedicated universal Autoplay engine supporting:
 * - YouTube tracks (direct RD AutoMix)
 * - Non-YouTube tracks (SoundCloud, Spotify, HTTP, direct queries) by first
 *   finding the matching YouTube video ID and pulling its RD AutoMix
 * - Smart filtering (no repeats, no live streams, no 1hr compilations, no duplicate versions)
 * - Per-guild recommendation batch cache for instant zero-latency next tracks
 * - Multi-engine fallback if RD AutoMix fails on a public Lavalink node
 */
class AutoplayEngine {
    lavalink;
    config;
    guildBatches = new Map();
    constructor(lavalink, config) {
        this.lavalink = lavalink;
        this.config = config;
    }
    clearGuild(guildId) {
        this.guildBatches.delete(guildId);
    }
    async getNextTrack(guildId, seedTrack, history) {
        // 1. Try cached AutoMix batch first for instant next track.
        const cached = this.takeFromBatch(guildId, seedTrack, history);
        if (cached) {
            log.info(`Autoplay (cached mix) queued "${cached.title}" in guild ${guildId}.`);
            return cached;
        }
        // 2. Resolve a YouTube video ID (directly or by matching non-YT track on YouTube).
        const youtubeId = await this.resolveYouTubeSeedId(seedTrack);
        let rawCandidates = [];
        // 3. Pull YouTube AutoMix (RD{videoId}) with multi-node failover.
        if (youtubeId) {
            const mixUrl = `https://www.youtube.com/watch?v=${youtubeId}&list=RD${youtubeId}`;
            try {
                const res = await this.lavalink.resolveIdentifier(mixUrl, 4_000);
                rawCandidates = extractTracks(res);
                log.debug(`AutoMix RD${youtubeId} returned ${rawCandidates.length} candidate(s).`);
            }
            catch (err) {
                log.warn(`AutoMix RD${youtubeId} failed: ${err instanceof Error ? err.message : err}`);
            }
        }
        // 4. Multi-engine search fallback if AutoMix is unavailable or empty.
        if (rawCandidates.length === 0) {
            rawCandidates = await this.searchFallbackCandidates(seedTrack);
        }
        if (rawCandidates.length === 0) {
            log.warn(`Autoplay found 0 candidates for "${seedTrack.title}" in guild ${guildId}.`);
            return null;
        }
        // 5. Score, filter, cache batch, and pick the best fresh recommendation.
        const seedTitleNorm = normalizeForDedupe(cleanTrackTitle(seedTrack.title));
        const filtered = rawCandidates
            .filter((t) => {
            if (!t?.info?.identifier)
                return false;
            if (t.info.identifier === seedTrack.identifier)
                return false;
            if (youtubeId && t.info.identifier === youtubeId)
                return false;
            if (history.has(t.info.identifier))
                return false;
            if (t.info.isStream)
                return false;
            const len = Number(t.info.length) || 0;
            if (len > 0 && (len < MIN_DURATION_MS || len > MAX_DURATION_MS))
                return false;
            return true;
        })
            .map((t) => (0, types_1.toCompactTrack)(t, 'autoplay'));
        // Prefer songs with a different title (avoid duplicate lyric / slowed versions).
        const distinctTitle = filtered.filter((t) => {
            const candNorm = normalizeForDedupe(cleanTrackTitle(t.title));
            return candNorm.length > 0 && candNorm !== seedTitleNorm;
        });
        const pool = distinctTitle.length > 0 ? distinctTitle : filtered;
        const chosen = pool[0] ?? null;
        if (!chosen) {
            // Last-resort: pick any track from rawCandidates that isn't the seed.
            const fallbackRaw = rawCandidates.find((t) => t?.info?.identifier && t.info.identifier !== seedTrack.identifier);
            if (fallbackRaw) {
                return (0, types_1.toCompactTrack)(fallbackRaw, 'autoplay');
            }
            return null;
        }
        // Cache remaining pool for instant subsequent autoplay transitions.
        const remaining = pool.slice(1, MAX_BATCH_PER_GUILD + 1);
        if (remaining.length > 0) {
            this.guildBatches.set(guildId, remaining);
        }
        log.info(`Autoplay queued "${chosen.title}" in guild ${guildId} (cached ${remaining.length} more).`);
        return chosen;
    }
    takeFromBatch(guildId, seedTrack, history) {
        const batch = this.guildBatches.get(guildId);
        if (!batch || batch.length === 0)
            return null;
        const seedTitleNorm = normalizeForDedupe(cleanTrackTitle(seedTrack.title));
        while (batch.length > 0) {
            const next = batch.shift();
            if (history.has(next.identifier))
                continue;
            if (next.identifier === seedTrack.identifier)
                continue;
            const candNorm = normalizeForDedupe(cleanTrackTitle(next.title));
            if (candNorm && candNorm === seedTitleNorm)
                continue;
            return next;
        }
        this.guildBatches.delete(guildId);
        return null;
    }
    async resolveYouTubeSeedId(seedTrack) {
        if (YT_ID_REGEX.test(seedTrack.identifier)) {
            return seedTrack.identifier;
        }
        const author = cleanArtistName(seedTrack.author);
        const title = cleanTrackTitle(seedTrack.title);
        const query = [author, title].filter(Boolean).join(' ').trim();
        if (!query)
            return null;
        for (const engine of ['ytmsearch', 'ytsearch']) {
            try {
                const res = await this.lavalink.resolveIdentifier(`${engine}:${query}`, 3_500);
                const tracks = extractTracks(res);
                const match = tracks.find((t) => t?.info?.identifier && YT_ID_REGEX.test(t.info.identifier));
                if (match) {
                    log.debug(`Mapped non-YT track "${seedTrack.title}" -> YT ID ${match.info.identifier}`);
                    return match.info.identifier;
                }
            }
            catch {
                // Try next engine
            }
        }
        return null;
    }
    async searchFallbackCandidates(seedTrack) {
        const author = cleanArtistName(seedTrack.author);
        const title = cleanTrackTitle(seedTrack.title);
        const queries = [
            author ? `${author} songs` : '',
            author && title ? `${author} ${title} similar` : '',
            title ? `${title} mix` : '',
        ].filter(Boolean);
        for (const query of queries) {
            for (const engine of this.config.fallbackEngines) {
                try {
                    const res = await this.lavalink.resolveIdentifier(`${engine}:${query}`, 3_500);
                    const tracks = extractTracks(res);
                    if (tracks.length > 0)
                        return tracks;
                }
                catch {
                    // Continue to next engine/query
                }
            }
        }
        return [];
    }
}
exports.AutoplayEngine = AutoplayEngine;
//# sourceMappingURL=AutoplayEngine.js.map