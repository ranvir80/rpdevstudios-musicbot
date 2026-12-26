import type { LavalinkManager } from '../client/LavalinkManager';
import { SearchEngine } from '../types';
import { ResolveOptions, ResolveResult } from './types';
export declare class LavalinkResolver {
    private readonly lavalink;
    constructor(lavalink: LavalinkManager);
    resolve(query: string, engines: SearchEngine[], options: ResolveOptions): Promise<ResolveResult>;
    resolveSingleIdentifier(identifier: string, engineLabel: string, options: ResolveOptions, resolveOpts?: {
        requirePlayable?: boolean;
        timeoutMs?: number;
    }): Promise<ResolveResult>;
}
