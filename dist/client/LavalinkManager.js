"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LavalinkManager = void 0;
const shoukaku_1 = require("shoukaku");
const branding_1 = require("../utils/branding");
const logger_1 = require("../utils/logger");
const log = (0, logger_1.createLogger)('Lavalink');
/**
 * Shoukaku node state enum mapping.
 * 0 = CONNECTING, 1 = CONNECTED, 2 = DISCONNECTING, 3 = DISCONNECTED
 */
const NODE_STATE_NAMES = {
    0: 'CONNECTING',
    1: 'CONNECTED',
    2: 'DISCONNECTING',
    3: 'DISCONNECTED',
};
const SUPERVISOR_TICK_MS = 10_000;
const INITIAL_BACKOFF_MS = 15_000;
const MAX_BACKOFF_MS = 120_000;
const DEFAULT_NODE_WAIT_MS = 3_000;
const RESOLVE_TIMEOUT_MS = 3_500;
const SLOW_NODE_COOLDOWN_MS = 30_000;
class LavalinkManager {
    shoukaku;
    client;
    supervisor = null;
    backoff = new Map();
    closeCounts = new Map();
    nodeCooldowns = new Map();
    nodeLatencyMs = new Map();
    activeNodeName = null;
    started = false;
    constructor(client) {
        this.client = client;
        const nodes = this.client.config.nodes;
        log.info(`Configured ${nodes.length} node(s): ${nodes
            .map((n) => `${n.name} (${n.secure ? 'wss' : 'ws'}://${n.url})`)
            .join(', ')}`);
        this.shoukaku = new shoukaku_1.Shoukaku(new shoukaku_1.Connectors.DiscordJS(this.client), nodes, {
            moveOnDisconnect: true,
            resume: true,
            resumeTimeout: 60,
            // NOTE: Shoukaku expects seconds. Fast failover: 1-2 tries max on startup.
            reconnectTries: 2,
            reconnectInterval: 2,
            restTimeout: 4,
            userAgent: branding_1.BRAND.userAgent,
            // Always pick the healthiest node (lowest CPU + dropped/deficit audio frames).
            nodeResolver: () => this.getConnectedNodes()[0],
        });
        this.bindEvents();
    }
    /**
     * Starts the node supervisor (called from MusicClient.start() AFTER config validation).
     */
    start() {
        if (this.started)
            return;
        this.started = true;
        this.supervisor = setInterval(() => this.ensureNodes(), SUPERVISOR_TICK_MS);
        if (typeof this.supervisor.unref === 'function') {
            this.supervisor.unref();
        }
    }
    ensureNodes() {
        if (!this.client.isReady())
            return;
        const now = Date.now();
        for (const node of this.client.config.nodes) {
            if (this.shoukaku.nodes.has(node.name)) {
                this.backoff.delete(node.name);
                continue;
            }
            const state = this.backoff.get(node.name);
            if (state && now < state.nextRetryAt)
                continue;
            const attempts = (state?.attempts ?? 0) + 1;
            const delay = Math.min(INITIAL_BACKOFF_MS * Math.pow(2, attempts - 1), MAX_BACKOFF_MS);
            this.backoff.set(node.name, { attempts, nextRetryAt: now + delay });
            log.warn(`Node "${node.name}" is offline; re-registering (attempt ${attempts}, next retry in ${Math.round(delay / 1000)}s).`);
            try {
                this.shoukaku.addNode(node);
            }
            catch (error) {
                log.error(`Failed to register node "${node.name}":`, error);
            }
        }
    }
    promoteNextHealthyNode(downNodeName) {
        if (this.activeNodeName !== downNodeName)
            return;
        const next = this.getConnectedNodes().find((n) => n.name !== downNodeName);
        if (next) {
            this.activeNodeName = next.name;
            log.info(`Active node switched: "${downNodeName}" -> "${next.name}"`);
        }
        else {
            this.activeNodeName = null;
        }
    }
    bindEvents() {
        if (process.env.LAVALINK_DEBUG === 'true') {
            this.shoukaku.on('debug', (name, info) => {
                log.debug(`[${name}] ${info}`);
            });
        }
        this.shoukaku.on('ready', (name, lavalinkResume, libraryResume) => {
            this.backoff.delete(name);
            this.closeCounts.delete(name);
            this.nodeCooldowns.delete(name);
            log.info(`Node "${name}" ready (lavalinkResumed=${lavalinkResume}, libraryResumed=${libraryResume}).`);
            // Re-pick the lowest-penalty healthy node rather than blindly sticking to the first one to handshake.
            const best = this.getConnectedNodes()[0];
            if (best && this.activeNodeName !== best.name) {
                this.activeNodeName = best.name;
                log.info(`Active node selected: "${best.name}" (lowest load/penalty).`);
            }
        });
        this.shoukaku.on('error', (name, error) => {
            const rawName = name;
            const nodeName = typeof rawName === 'string' ? rawName : '(unknown)';
            const detail = error?.message ??
                (rawName instanceof Error ? rawName.message : String(rawName ?? 'unknown error'));
            log.error(`Node "${nodeName}" error: ${detail}`);
            this.promoteNextHealthyNode(nodeName);
        });
        this.shoukaku.on('close', (name, code, reason) => {
            const count = (this.closeCounts.get(name) ?? 0) + 1;
            this.closeCounts.set(name, count);
            this.nodeCooldowns.set(name, Date.now() + SLOW_NODE_COOLDOWN_MS);
            this.promoteNextHealthyNode(name);
            // Avoid flooding logs when a dead node repeatedly drops with code 1006.
            if (count === 1 || count === 3 || count % 10 === 0) {
                log.warn(`Node "${name}" closed (code=${code}, reason="${reason || 'none'}", count=${count}).`);
            }
        });
        this.shoukaku.on('reconnecting', (name, reconnectsLeft, reconnectInterval) => {
            log.warn(`Node "${name}" reconnecting in ${reconnectInterval}s (${reconnectsLeft} tries left).`);
        });
        this.shoukaku.on('disconnect', (name, count) => {
            this.nodeCooldowns.set(name, Date.now() + SLOW_NODE_COOLDOWN_MS);
            this.promoteNextHealthyNode(name);
            log.warn(`Node "${name}" disconnected (affected players: ${count}).`);
        });
    }
    /**
     * Scores a node for audio smoothness & speed (lower is better):
     * factors in Lavalink penalty, CPU load, dropped/deficit audio frames, and measured latency.
     */
    scoreNode(node) {
        const base = node.penalties ?? 0;
        const cpu = (node.stats?.cpu?.lavalinkLoad ?? 0) * 100;
        const nulled = node.stats?.frameStats?.nulled ?? 0;
        const deficit = node.stats?.frameStats?.deficit ?? 0;
        const latencyPenalty = (this.nodeLatencyMs.get(node.name) ?? 500) / 50;
        return base + cpu * 2 + nulled * 5 + deficit * 3 + latencyPenalty;
    }
    /**
     * Returns connected nodes sorted by real-time audio health
     * (non-cooled-down first, lowest CPU/frame-drop score first).
     */
    getConnectedNodes() {
        const now = Date.now();
        return [...this.shoukaku.nodes.values()]
            .filter((node) => node.state === 1)
            .sort((a, b) => {
            const aCool = (this.nodeCooldowns.get(a.name) ?? 0) > now ? 1 : 0;
            const bCool = (this.nodeCooldowns.get(b.name) ?? 0) > now ? 1 : 0;
            if (aCool !== bCool)
                return aCool - bCool;
            return this.scoreNode(a) - this.scoreNode(b);
        });
    }
    getIdealNode() {
        const best = this.getConnectedNodes()[0];
        if (best) {
            this.activeNodeName = best.name;
            return best;
        }
        return this.shoukaku.getIdealNode();
    }
    /**
     * Snapshot of every configured node (including dropped/offline nodes).
     */
    getNodeStatuses() {
        const statuses = [];
        const liveNames = new Set();
        for (const node of this.shoukaku.nodes.values()) {
            liveNames.add(node.name);
            const cfg = this.client.config.nodes.find((c) => c.name === node.name);
            const stats = node.stats;
            statuses.push({
                name: node.name,
                state: NODE_STATE_NAMES[node.state] ?? String(node.state),
                url: cfg ? `${cfg.secure ? 'wss' : 'ws'}://${cfg.url}` : '(unknown)',
                group: cfg?.group,
                players: stats?.players ?? 0,
                playingPlayers: stats?.playingPlayers ?? 0,
                uptimeMs: stats?.uptime ?? 0,
                cpuLoad: stats?.cpu ? Math.round(stats.cpu.lavalinkLoad * 100) : 0,
                memoryUsedMb: stats?.memory ? Math.round(stats.memory.used / 1024 / 1024) : 0,
                memoryAllocatedMb: stats?.memory ? Math.round(stats.memory.allocated / 1024 / 1024) : 0,
                penalty: Math.round(node.penalties ?? 0),
                latencyMs: this.nodeLatencyMs.get(node.name) ?? null,
                active: node.name === this.activeNodeName,
            });
        }
        for (const cfg of this.client.config.nodes) {
            if (!liveNames.has(cfg.name)) {
                statuses.push({
                    name: cfg.name,
                    state: 'OFFLINE',
                    url: `${cfg.secure ? 'wss' : 'ws'}://${cfg.url}`,
                    group: cfg.group,
                    players: 0,
                    playingPlayers: 0,
                    uptimeMs: 0,
                    cpuLoad: 0,
                    memoryUsedMb: 0,
                    memoryAllocatedMb: 0,
                    penalty: 0,
                    latencyMs: null,
                    active: false,
                });
            }
        }
        return statuses;
    }
    buildNoNodeError() {
        const statuses = this.getNodeStatuses();
        if (statuses.length === 0)
            return 'No audio node is configured.';
        const detail = statuses.map((s) => `${s.name} [${s.state}]`).join(', ');
        return (`No audio node is connected. Status: ${detail}. ` +
            'Verify Lavalink is running and check your node config.');
    }
    /**
     * Returns a connected node, waiting briefly if one is still handshaking.
     */
    async waitForNode(timeoutMs = DEFAULT_NODE_WAIT_MS) {
        const immediate = this.getIdealNode();
        if (immediate)
            return immediate;
        const isConnecting = [...this.shoukaku.nodes.values()].some((node) => node.state === 0);
        if (isConnecting) {
            const deadline = Date.now() + timeoutMs;
            while (Date.now() < deadline) {
                await new Promise((resolve) => setTimeout(resolve, 100));
                const node = this.getIdealNode();
                if (node)
                    return node;
            }
        }
        throw new Error(this.buildNoNodeError());
    }
    /**
     * Resolves a Lavalink identifier by racing all connected nodes in parallel (`Promise.any`).
     * The fastest node returning a genuinely playable result (`track`, non-empty `playlist`,
     * or non-empty `search`) wins immediately. Nodes returning `empty` or `error` (e.g. missing
     * a plugin or rate-limited on YouTube) will never beat another healthy node that succeeds.
     */
    async resolveIdentifier(identifier, timeoutMs = RESOLVE_TIMEOUT_MS, opts) {
        await this.waitForNode();
        const candidates = this.getConnectedNodes();
        if (candidates.length === 0) {
            throw new Error(this.buildNoNodeError());
        }
        const requirePlayable = opts?.requirePlayable ?? true;
        const timers = [];
        let settled = false;
        let fallbackEmpty = null;
        let fallbackError = null;
        const isPlayable = (res) => {
            if (!res)
                return false;
            if (res.loadType === 'track')
                return true;
            if (res.loadType === 'playlist')
                return Array.isArray(res.data?.tracks) && res.data.tracks.length > 0;
            if (res.loadType === 'search')
                return Array.isArray(res.data) && res.data.length > 0;
            return false;
        };
        const racePromises = candidates.map((node) => {
            const startedAt = Date.now();
            return new Promise((resolve, reject) => {
                const timer = setTimeout(() => {
                    if (!settled) {
                        this.nodeCooldowns.set(node.name, Date.now() + SLOW_NODE_COOLDOWN_MS);
                    }
                    reject(new Error(`Node "${node.name}" timed out after ${timeoutMs}ms`));
                }, timeoutMs);
                timers.push(timer);
                node.rest
                    .resolve(identifier)
                    .then((res) => {
                    clearTimeout(timer);
                    const elapsed = Date.now() - startedAt;
                    if (!settled) {
                        const prev = this.nodeLatencyMs.get(node.name) ?? elapsed;
                        this.nodeLatencyMs.set(node.name, Math.round(prev * 0.6 + elapsed * 0.4));
                        this.nodeCooldowns.delete(node.name);
                    }
                    if (requirePlayable && !isPlayable(res)) {
                        const lt = res?.loadType;
                        if (lt === 'empty')
                            fallbackEmpty = res ?? null;
                        else if (lt === 'error')
                            fallbackError = res ?? null;
                        reject(new Error(`Node "${node.name}" returned non-playable loadType=${lt ?? 'null'}`));
                        return;
                    }
                    settled = true;
                    resolve(res ?? null);
                })
                    .catch((err) => {
                    clearTimeout(timer);
                    if (!settled) {
                        this.nodeCooldowns.set(node.name, Date.now() + SLOW_NODE_COOLDOWN_MS);
                    }
                    reject(err);
                });
            });
        });
        try {
            return await Promise.any(racePromises);
        }
        catch (aggregateErr) {
            settled = true;
            if (requirePlayable && (fallbackEmpty || fallbackError)) {
                // At least one node responded validly (with empty/error) — let caller fall back cleanly.
                return fallbackEmpty ?? fallbackError;
            }
            const msg = aggregateErr instanceof AggregateError
                ? aggregateErr.errors
                    .map((e) => (e instanceof Error ? e.message : String(e)))
                    .join('; ')
                : String(aggregateErr);
            log.warn(`All connected Lavalink nodes failed for "${identifier}": ${msg}`);
            throw new Error('All connected Lavalink nodes failed to resolve this query.');
        }
        finally {
            settled = true;
            for (const timer of timers)
                clearTimeout(timer);
        }
    }
    /**
     * Stops the supervisor, closes all Shoukaku node connections, and removes listeners.
     */
    destroy() {
        if (this.supervisor) {
            clearInterval(this.supervisor);
            this.supervisor = null;
        }
        this.started = false;
        this.backoff.clear();
        this.closeCounts.clear();
        this.nodeCooldowns.clear();
        this.nodeLatencyMs.clear();
        for (const node of [...this.shoukaku.nodes.values()]) {
            try {
                this.shoukaku.removeNode(node.name, 'Client shutdown');
            }
            catch {
                // Ignore teardown errors
            }
        }
        this.shoukaku.removeAllListeners();
    }
}
exports.LavalinkManager = LavalinkManager;
//# sourceMappingURL=LavalinkManager.js.map