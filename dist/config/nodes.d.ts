import { LavalinkNodeConfig } from '../types';
/**
 * Builds a clean `host:port` address for Shoukaku from possibly sloppy input
 * (scheme prefixes, trailing slashes, or a port already embedded in host).
 */
export declare function normalizeNodeAddress(rawHost: string, rawPort?: string | number): string;
/**
 * Resolves 1–5+ Lavalink nodes in priority order:
 * 1. `LAVALINK_NODES_FILE` env var or `config/lavalink.nodes.json`
 * 2. `LAVALINK_NODES_JSON` env var
 * 3. Indexed env vars (`LAVALINK_NODE_1_HOST`, `LAVALINK_NODE_2_HOST`, ...)
 * 4. Legacy single-node env vars (`LAVALINK_HOST`, `LAVALINK_PORT`, ...)
 */
export declare function loadLavalinkNodes(): LavalinkNodeConfig[];
