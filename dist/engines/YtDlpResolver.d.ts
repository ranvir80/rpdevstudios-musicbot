import type { LavalinkResolver } from './LavalinkResolver';
import { SearchEngine } from '../types';
import { ResolveOptions, ResolveResult } from './types';
export declare class YtDlpResolver {
    private readonly lavalinkResolver;
    private readonly enabled;
    private readonly configuredCookiesPath?;
    private disabledReason;
    private warnedInvalidCookies;
    constructor(lavalinkResolver: LavalinkResolver, enabled: boolean, configuredCookiesPath?: string | undefined);
    private resolveCookiesPath;
    isAvailable(): boolean;
    hasCookies(): boolean;
    private runYtDlp;
    /**
     * Uses `youtube-dl-exec` as a resilient fallback to extract metadata (title, artist,
     * direct stream URL) when Lavalink cannot resolve a URL or search query.
     * Automatically attaches `YTDLP_COOKIES_PATH` (or `config/cookies.txt`) when present.
     */
    resolve(query: string, searchEngines: SearchEngine[], options: ResolveOptions): Promise<ResolveResult>;
}
