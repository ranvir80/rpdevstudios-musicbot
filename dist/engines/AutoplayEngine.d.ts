import type { LavalinkManager } from '../client/LavalinkManager';
import type { BotConfig, CompactTrack } from '../types';
/**
 * Dedicated universal Autoplay engine supporting:
 * - YouTube tracks (direct RD AutoMix)
 * - Non-YouTube tracks (SoundCloud, Spotify, HTTP, direct queries) by first
 *   finding the matching YouTube video ID and pulling its RD AutoMix
 * - Smart filtering (no repeats, no live streams, no 1hr compilations, no duplicate versions)
 * - Per-guild recommendation batch cache for instant zero-latency next tracks
 * - Multi-engine fallback if RD AutoMix fails on a public Lavalink node
 */
export declare class AutoplayEngine {
    private readonly lavalink;
    private readonly config;
    private readonly guildBatches;
    constructor(lavalink: LavalinkManager, config: BotConfig);
    clearGuild(guildId: string): void;
    getNextTrack(guildId: string, seedTrack: CompactTrack, history: Set<string>): Promise<CompactTrack | null>;
    private takeFromBatch;
    private resolveYouTubeSeedId;
    private searchFallbackCandidates;
}
