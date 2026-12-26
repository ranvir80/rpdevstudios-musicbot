import type { BotConfig, CompactTrack } from '../types';
import type { LavalinkManager } from '../client/LavalinkManager';
import { LavalinkResolver } from './LavalinkResolver';
import { SpotifyResolver } from './SpotifyResolver';
import { YtDlpResolver } from './YtDlpResolver';
import { ResolveOptions, ResolveResult } from './types';
/**
 * Unified engine-level track resolver orchestrating:
 * 1. Spotify URLs -> `spotify-url-info` -> Lavalink matching
 * 2. Lavalink v4 multi-node resolution with configured fallback search engines
 * 3. `youtube-dl-exec` fallback when Lavalink returns empty/error
 */
export declare class TrackResolver {
    private readonly config;
    readonly lavalink: LavalinkResolver;
    readonly spotify: SpotifyResolver;
    readonly ytdlp: YtDlpResolver;
    private readonly cache;
    private readonly autocompleteCache;
    constructor(lavalinkManager: LavalinkManager, config: BotConfig);
    private buildEngineOrder;
    private getCached;
    private setCached;
    resolve(rawQuery: string, options: ResolveOptions): Promise<ResolveResult>;
    /**
     * Fast autocomplete search (cached 60s, Lavalink only, single engine).
     */
    autocomplete(query: string): Promise<CompactTrack[]>;
    clearCache(): void;
}
