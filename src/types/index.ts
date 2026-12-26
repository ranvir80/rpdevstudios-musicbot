export type SearchEngine = 'ytsearch' | 'ytmsearch' | 'scsearch' | 'spsearch';

export type TrackSource = 'youtube' | 'spotify' | 'soundcloud' | 'ytdlp' | 'http' | 'other';

export interface CompactTrack {
  encoded: string;
  title: string;
  author: string;
  length: number;
  identifier: string;
  uri?: string;
  artworkUrl?: string;
  source?: TrackSource;
  requesterId: string;
  requesterName?: string;
  isStream?: boolean;
}

export enum RepeatMode {
  OFF = 'OFF',
  TRACK = 'TRACK',
  QUEUE = 'QUEUE',
}

export enum PlayerState {
  IDLE = 'IDLE',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
  DESTROYED = 'DESTROYED',
}

export interface QueueOptions {
  guildId: string;
  textChannelId: string;
  voiceChannelId: string;
  deafen?: boolean;
}

export interface LavalinkNodeConfig {
  name: string;
  url: string;
  auth: string;
  secure?: boolean;
  group?: string;
}

export interface BotConfig {
  token: string;
  clientId: string;
  guildId?: string;
  ownerIds: string[];
  defaultVolume: number;
  defaultSearchEngine: SearchEngine;
  fallbackEngines: SearchEngine[];
  enableYtDlpFallback: boolean;
  ytdlpCookiesPath?: string;
  inactivityTimeoutSeconds: number;
  emptyChannelTimeoutSeconds: number;
  maxQueueSize: number;
  maxPlaylistTracks: number;
  ephemeralReplies: boolean;
  autoSyncCommands: boolean;
  nodes: LavalinkNodeConfig[];
}

export function detectTrackSource(uri?: string, sourceName?: string): TrackSource {
  const src = (sourceName ?? '').toLowerCase();
  const url = (uri ?? '').toLowerCase();

  if (src === 'spotify' || url.includes('spotify.com')) return 'spotify';
  if (src === 'soundcloud' || url.includes('soundcloud.com') || url.includes('snd.sc')) {
    return 'soundcloud';
  }
  if (
    src === 'youtube' ||
    src === 'ytmusic' ||
    url.includes('youtube.com') ||
    url.includes('youtu.be')
  ) {
    return 'youtube';
  }
  if (src === 'http' || url.startsWith('http://') || url.startsWith('https://')) {
    return 'http';
  }
  return 'other';
}

export interface RawLavalinkTrack {
  encoded: string;
  info: {
    identifier: string;
    author: string;
    length: number;
    title: string;
    uri?: string;
    artworkUrl?: string;
    isStream?: boolean;
    sourceName?: string;
  };
}

export function toCompactTrack(
  rawTrack: RawLavalinkTrack,
  requesterId: string,
  requesterName?: string,
  overrideSource?: TrackSource
): CompactTrack {
  return {
    encoded: rawTrack.encoded,
    title: rawTrack.info.title || 'Unknown Title',
    author: rawTrack.info.author || 'Unknown Artist',
    length: Number(rawTrack.info.length) || 0,
    identifier: rawTrack.info.identifier,
    uri: rawTrack.info.uri,
    artworkUrl: rawTrack.info.artworkUrl,
    source: overrideSource ?? detectTrackSource(rawTrack.info.uri, rawTrack.info.sourceName),
    requesterId,
    requesterName,
    isStream: Boolean(rawTrack.info.isStream),
  };
}
