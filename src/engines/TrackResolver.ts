import type { BotConfig, CompactTrack, SearchEngine } from '../types';
import type { LavalinkManager } from '../client/LavalinkManager';
import { LavalinkResolver } from './LavalinkResolver';
import { SpotifyResolver } from './SpotifyResolver';
import { YtDlpResolver } from './YtDlpResolver';
import { ResolveOptions, ResolveResult } from './types';
import { createLogger } from '../utils/logger';

const log = createLogger('TrackResolver');

interface CacheEntry {
  result: ResolveResult;
  expiresAt: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const AUTOCOMPLETE_TTL_MS = 60 * 1000;
const MAX_CACHE_ENTRIES = 100;

interface AutocompleteCacheEntry {
  tracks: CompactTrack[];
  expiresAt: number;
}

/**
 * Unified engine-level track resolver orchestrating:
 * 1. Spotify URLs -> `spotify-url-info` -> Lavalink matching
 * 2. Lavalink v4 multi-node resolution with configured fallback search engines
 * 3. `youtube-dl-exec` fallback when Lavalink returns empty/error
 */
export class TrackResolver {
  public readonly lavalink: LavalinkResolver;
  public readonly spotify: SpotifyResolver;
  public readonly ytdlp: YtDlpResolver;
  private readonly cache = new Map<string, CacheEntry>();
  private readonly autocompleteCache = new Map<string, AutocompleteCacheEntry>();

  constructor(
    lavalinkManager: LavalinkManager,
    private readonly config: BotConfig
  ) {
    this.lavalink = new LavalinkResolver(lavalinkManager);
    this.spotify = new SpotifyResolver(this.lavalink);
    this.ytdlp = new YtDlpResolver(
      this.lavalink,
      config.enableYtDlpFallback,
      config.ytdlpCookiesPath
    );
  }

  private buildEngineOrder(override?: SearchEngine): SearchEngine[] {
    if (!override) return this.config.fallbackEngines;
    return Array.from(new Set<SearchEngine>([override, ...this.config.fallbackEngines]));
  }

  private getCached(key: string, options: ResolveOptions): ResolveResult | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    // Re-tag requester so cached tracks credit the current user.
    const r = entry.result;
    if (r.kind !== 'track' && r.kind !== 'playlist' && r.kind !== 'search') return null;

    const tracks: CompactTrack[] = r.tracks.map((t) => ({
      ...t,
      requesterId: options.requesterId,
      requesterName: options.requesterName,
    }));

    return { ...r, tracks };
  }

  private setCached(key: string, result: ResolveResult): void {
    if (result.kind === 'empty' || result.kind === 'error') return;

    const now = Date.now();
    if (this.cache.size >= MAX_CACHE_ENTRIES) {
      for (const [k, v] of this.cache) {
        if (now > v.expiresAt) this.cache.delete(k);
      }
    }
    if (this.cache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }

    this.cache.set(key, {
      result,
      expiresAt: now + CACHE_TTL_MS,
    });
  }

  public async resolve(rawQuery: string, options: ResolveOptions): Promise<ResolveResult> {
    const query = rawQuery.trim();
    if (!query) return { kind: 'empty' };

    const engineOrder = this.buildEngineOrder(options.engine);
    const cacheKey = `${engineOrder[0]}::${query.toLowerCase()}`;

    const cached = this.getCached(cacheKey, options);
    if (cached) {
      log.debug(`Cache hit for "${query}"`);
      return cached;
    }

    const resolveOptions: ResolveOptions = {
      ...options,
      maxPlaylistTracks: options.maxPlaylistTracks ?? this.config.maxPlaylistTracks,
    };

    // 1. Spotify URLs handled by spotify-url-info (no LavaSrc required).
    if (this.spotify.isSpotifyUrl(query)) {
      const spResult = await this.spotify.resolve(query, engineOrder, resolveOptions);
      if (spResult.kind !== 'empty' && spResult.kind !== 'error') {
        this.setCached(cacheKey, spResult);
        return spResult;
      }
      // If LavaSrc is enabled on Lavalink, give it a chance before returning error.
      if (this.config.defaultSearchEngine !== 'spsearch') {
        return spResult;
      }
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
  public async autocomplete(query: string): Promise<CompactTrack[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2 || /^https?:\/\//i.test(trimmed)) return [];

    const key = trimmed.toLowerCase();
    const now = Date.now();
    const cached = this.autocompleteCache.get(key);
    if (cached) {
      if (now < cached.expiresAt) return cached.tracks;
      this.autocompleteCache.delete(key);
    }

    try {
      const res = await this.lavalink.resolve(trimmed, [this.config.defaultSearchEngine], {
        requesterId: 'autocomplete',
      });
      const tracks =
        res.kind === 'search' || res.kind === 'track' ? res.tracks.slice(0, 8) : [];

      if (this.autocompleteCache.size >= MAX_CACHE_ENTRIES) {
        for (const [k, v] of this.autocompleteCache) {
          if (now >= v.expiresAt) this.autocompleteCache.delete(k);
        }
      }
      if (this.autocompleteCache.size >= MAX_CACHE_ENTRIES) {
        const oldest = this.autocompleteCache.keys().next().value;
        if (oldest) this.autocompleteCache.delete(oldest);
      }
      this.autocompleteCache.set(key, { tracks, expiresAt: now + AUTOCOMPLETE_TTL_MS });
      return tracks;
    } catch {
      return [];
    }
  }

  public clearCache(): void {
    this.cache.clear();
    this.autocompleteCache.clear();
  }
}
