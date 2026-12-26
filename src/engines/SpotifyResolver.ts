// eslint-disable-next-line @typescript-eslint/no-require-imports
const spotifyUrlInfoFactory = require('spotify-url-info') as (
  fetchFn: typeof fetch
) => SpotifyApi;
import type { LavalinkResolver } from './LavalinkResolver';
import { CompactTrack, SearchEngine } from '../types';
import { ResolveOptions, ResolveResult } from './types';
import { createLogger } from '../utils/logger';

const log = createLogger('SpotifyEngine');

const SPOTIFY_URL_REGEX =
  /^https?:\/\/(open\.)?spotify\.com\/(intl-[a-z]{2}\/)?(track|album|playlist|artist)\/[a-zA-Z0-9]+/i;

export interface SpotifyTrackMeta {
  title: string;
  artist: string;
  durationMs?: number;
  uri?: string;
}

interface SpotifyApi {
  getData(url: string): Promise<Record<string, any>>;
  getTracks(url: string): Promise<Array<Record<string, any>>>;
  getPreview(url: string): Promise<Record<string, any>>;
}

function createSpotifyApi(): SpotifyApi {
  return spotifyUrlInfoFactory(fetch) as unknown as SpotifyApi;
}

function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIdx = 0;

  async function worker(): Promise<void> {
    while (nextIdx < items.length) {
      const current = nextIdx++;
      results[current] = await fn(items[current]);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  return Promise.all(workers).then(() => results);
}

export class SpotifyResolver {
  private readonly api: SpotifyApi;

  constructor(private readonly lavalinkResolver: LavalinkResolver) {
    this.api = createSpotifyApi();
  }

  public isSpotifyUrl(query: string): boolean {
    return SPOTIFY_URL_REGEX.test(query.trim());
  }

  private extractArtist(raw: Record<string, any>): string {
    if (typeof raw.artist === 'string' && raw.artist.trim()) return raw.artist.trim();
    if (Array.isArray(raw.artists) && raw.artists.length > 0) {
      const names = raw.artists
        .map((a: any) => (typeof a === 'string' ? a : a?.name))
        .filter((n: unknown): n is string => typeof n === 'string' && n.trim().length > 0);
      if (names.length > 0) return names.join(', ');
    }
    if (typeof raw.subtitle === 'string' && raw.subtitle.trim()) return raw.subtitle.trim();
    return '';
  }

  private extractTitle(raw: Record<string, any>): string {
    return String(raw.name ?? raw.title ?? '').trim();
  }

  public async resolve(
    url: string,
    searchEngines: SearchEngine[],
    options: ResolveOptions
  ): Promise<ResolveResult> {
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
        this.api.getData(cleanUrl).catch(() => ({} as Record<string, any>)),
        this.api.getTracks(cleanUrl),
      ]);

      const entries: SpotifyTrackMeta[] = (rawTracks ?? [])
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

      const playlistName = String(
        metaData?.title ?? metaData?.name ?? 'Spotify Playlist'
      ).trim();

      // Match tracks against Lavalink in parallel (max 8, single primary engine for speed).
      // One failed track must never abort the whole playlist.
      const fastEngines = searchEngines.slice(0, 1);
      const matched = await mapWithConcurrency(entries, 8, async (entry) => {
        const q = entry.artist ? `${entry.artist} - ${entry.title}` : entry.title;
        try {
          return await this.matchOnLavalink(q, fastEngines, options, undefined);
        } catch {
          return null;
        }
      });

      const validTracks = matched.filter((t): t is CompactTrack => t !== null);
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
    } catch (err) {
      log.warn(`spotify-url-info failed for ${cleanUrl}:`, err instanceof Error ? err.message : err);
      return {
        kind: 'error',
        message: 'Could not read metadata from that Spotify link.',
      };
    }
  }

  private async matchOnLavalink(
    query: string,
    searchEngines: SearchEngine[],
    options: ResolveOptions,
    artworkHintUrl?: string
  ): Promise<CompactTrack | null> {
    const res = await this.lavalinkResolver.resolve(query, searchEngines, options);
    if (res.kind !== 'track' && res.kind !== 'search') return null;

    const first = res.tracks[0];
    if (!first) return null;

    return {
      ...first,
      source: 'spotify',
      ...(artworkHintUrl && !first.uri ? { uri: artworkHintUrl } : {}),
    };
  }
}
