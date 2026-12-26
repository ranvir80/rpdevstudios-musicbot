import { LavalinkResponse, Node, Shoukaku } from 'shoukaku';
import type { MusicClient } from './MusicClient';
export interface NodeStatus {
    name: string;
    state: string;
    url: string;
    group?: string;
    players: number;
    playingPlayers: number;
    uptimeMs: number;
    cpuLoad: number;
    memoryUsedMb: number;
    memoryAllocatedMb: number;
    penalty: number;
    latencyMs: number | null;
    active: boolean;
}
export declare class LavalinkManager {
    readonly shoukaku: Shoukaku;
    private readonly client;
    private supervisor;
    private readonly backoff;
    private readonly closeCounts;
    private readonly nodeCooldowns;
    private readonly nodeLatencyMs;
    private activeNodeName;
    private started;
    constructor(client: MusicClient);
    /**
     * Starts the node supervisor (called from MusicClient.start() AFTER config validation).
     */
    start(): void;
    private ensureNodes;
    private promoteNextHealthyNode;
    private bindEvents;
    /**
     * Scores a node for audio smoothness & speed (lower is better):
     * factors in Lavalink penalty, CPU load, dropped/deficit audio frames, and measured latency.
     */
    private scoreNode;
    /**
     * Returns connected nodes sorted by real-time audio health
     * (non-cooled-down first, lowest CPU/frame-drop score first).
     */
    getConnectedNodes(): Node[];
    getIdealNode(): Node | undefined;
    /**
     * Snapshot of every configured node (including dropped/offline nodes).
     */
    getNodeStatuses(): NodeStatus[];
    private buildNoNodeError;
    /**
     * Returns a connected node, waiting briefly if one is still handshaking.
     */
    waitForNode(timeoutMs?: number): Promise<Node>;
    /**
     * Resolves a Lavalink identifier by racing all connected nodes in parallel (`Promise.any`).
     * The fastest node returning a genuinely playable result (`track`, non-empty `playlist`,
     * or non-empty `search`) wins immediately. Nodes returning `empty` or `error` (e.g. missing
     * a plugin or rate-limited on YouTube) will never beat another healthy node that succeeds.
     */
    resolveIdentifier(identifier: string, timeoutMs?: number, opts?: {
        requirePlayable?: boolean;
    }): Promise<LavalinkResponse | null>;
    /**
     * Stops the supervisor, closes all Shoukaku node connections, and removes listeners.
     */
    destroy(): void;
}
