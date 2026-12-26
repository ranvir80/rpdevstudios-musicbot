import type { LavalinkResolver } from './LavalinkResolver';
import { SearchEngine } from '../types';
import { ResolveOptions, ResolveResult } from './types';
export interface SpotifyTrackMeta {
    title: string;
    artist: string;
    durationMs?: number;
    uri?: string;
}
export declare class SpotifyResolver {
    private readonly lavalinkResolver;
    private readonly api;
    constructor(lavalinkResolver: LavalinkResolver);
    isSpotifyUrl(query: string): boolean;
    private extractArtist;
    private extractTitle;
    resolve(url: string, searchEngines: SearchEngine[], options: ResolveOptions): Promise<ResolveResult>;
    private matchOnLavalink;
}
