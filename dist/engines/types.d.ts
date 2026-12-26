import { CompactTrack, SearchEngine, TrackSource } from '../types';
export interface ResolveSuccess {
    kind: 'track' | 'playlist' | 'search';
    tracks: CompactTrack[];
    playlistName?: string;
    source: TrackSource;
    engineUsed: string;
}
export interface ResolveFailure {
    kind: 'empty' | 'error';
    message?: string;
}
export type ResolveResult = ResolveSuccess | ResolveFailure;
export interface ResolveOptions {
    requesterId: string;
    requesterName?: string;
    engine?: SearchEngine;
    maxPlaylistTracks?: number;
}
