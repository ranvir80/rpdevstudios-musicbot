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
export declare enum RepeatMode {
    OFF = "OFF",
    TRACK = "TRACK",
    QUEUE = "QUEUE"
}
export declare enum PlayerState {
    IDLE = "IDLE",
    PLAYING = "PLAYING",
    PAUSED = "PAUSED",
    DESTROYED = "DESTROYED"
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
export declare function detectTrackSource(uri?: string, sourceName?: string): TrackSource;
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
export declare function toCompactTrack(rawTrack: RawLavalinkTrack, requesterId: string, requesterName?: string, overrideSource?: TrackSource): CompactTrack;
