import { LoadType } from 'shoukaku';
import type { LavalinkManager } from '../client/LavalinkManager';
import { CompactTrack, SearchEngine, toCompactTrack } from '../types';
import { ResolveOptions, ResolveResult } from './types';

export class LavalinkResolver {
  constructor(private readonly lavalink: LavalinkManager) {}

  public async resolve(
    query: string,
    engines: SearchEngine[],
    options: ResolveOptions
  ): Promise<ResolveResult> {
    const isUrl = /^https?:\/\//i.test(query);

    if (isUrl) {
      return this.resolveSingleIdentifier(query, 'lavalink:url', options);
    }

    let lastError: string | undefined;
    for (const engine of engines) {
      const result = await this.resolveSingleIdentifier(
        `${engine}:${query}`,
        `lavalink:${engine}`,
        options
      );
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

  public async resolveSingleIdentifier(
    identifier: string,
    engineLabel: string,
    options: ResolveOptions,
    resolveOpts?: { requirePlayable?: boolean; timeoutMs?: number }
  ): Promise<ResolveResult> {
    const response = await this.lavalink.resolveIdentifier(
      identifier,
      resolveOpts?.timeoutMs,
      { requirePlayable: resolveOpts?.requirePlayable ?? true }
    );
    if (!response || response.loadType === LoadType.EMPTY) {
      return { kind: 'empty' };
    }

    if (response.loadType === LoadType.ERROR) {
      return {
        kind: 'error',
        message: response.data?.message || 'Track failed to load on Lavalink.',
      };
    }

    const maxPlaylist = options.maxPlaylistTracks ?? 200;

    if (response.loadType === LoadType.PLAYLIST) {
      const tracks: CompactTrack[] = (response.data.tracks ?? [])
        .slice(0, maxPlaylist)
        .map((t) => toCompactTrack(t, options.requesterId, options.requesterName));

      if (tracks.length === 0) return { kind: 'empty' };

      return {
        kind: 'playlist',
        tracks,
        playlistName: response.data.info?.name || 'Playlist',
        source: tracks[0]?.source ?? 'other',
        engineUsed: engineLabel,
      };
    }

    if (response.loadType === LoadType.TRACK) {
      const track = toCompactTrack(
        response.data,
        options.requesterId,
        options.requesterName
      );
      return {
        kind: 'track',
        tracks: [track],
        source: track.source ?? 'other',
        engineUsed: engineLabel,
      };
    }

    if (response.loadType === LoadType.SEARCH) {
      const rawTracks = response.data ?? [];
      if (rawTracks.length === 0) return { kind: 'empty' };
      const tracks = rawTracks
        .slice(0, 10)
        .map((t) => toCompactTrack(t, options.requesterId, options.requesterName));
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
