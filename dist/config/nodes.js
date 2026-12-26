"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeNodeAddress = normalizeNodeAddress;
exports.loadLavalinkNodes = loadLavalinkNodes;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const logger_1 = require("../utils/logger");
const log = (0, logger_1.createLogger)('Nodes');
function readEnv(key) {
    return (process.env[key] ?? '').trim();
}
/**
 * Builds a clean `host:port` address for Shoukaku from possibly sloppy input
 * (scheme prefixes, trailing slashes, or a port already embedded in host).
 */
function normalizeNodeAddress(rawHost, rawPort) {
    const host = rawHost.replace(/^[a-z]+:\/\//i, '').replace(/\/+$/, '').trim();
    if (!host)
        return '';
    if (host.includes(':'))
        return host;
    const portNum = typeof rawPort === 'number' ? rawPort : Number.parseInt(String(rawPort ?? ''), 10);
    return `${host}:${Number.isFinite(portNum) && portNum > 0 ? portNum : 2333}`;
}
function parseBool(value, rawHost) {
    if (typeof value === 'boolean')
        return value;
    if (typeof value === 'string' && value.trim()) {
        return value.trim().toLowerCase() === 'true';
    }
    return /^(https|wss):\/\//i.test(rawHost);
}
function sanitizeNodeEntry(raw, index) {
    const rawHost = String(raw.host ?? raw.url ?? '').trim();
    if (!rawHost)
        return null;
    const url = normalizeNodeAddress(rawHost, raw.port);
    if (!url)
        return null;
    const name = String(raw.name ?? '').trim() || `Lavalink-Node-${index + 1}`;
    const auth = String(raw.password ?? raw.auth ?? '').trim() || 'youshallnotpass';
    const secure = parseBool(raw.secure, rawHost);
    const group = typeof raw.group === 'string' && raw.group.trim() ? raw.group.trim() : undefined;
    return { name, url, auth, secure, group };
}
function parseNodeArray(raw, sourceLabel) {
    if (!Array.isArray(raw)) {
        log.warn(`${sourceLabel} must be a JSON array.`);
        return [];
    }
    return raw
        .map((entry, idx) => entry && typeof entry === 'object'
        ? sanitizeNodeEntry(entry, idx)
        : null)
        .filter((n) => n !== null);
}
function loadNodesFromJsonFile(filePath) {
    if (!fs_1.default.existsSync(filePath))
        return [];
    try {
        return parseNodeArray(JSON.parse(fs_1.default.readFileSync(filePath, 'utf8')), `Node file ${filePath}`);
    }
    catch (err) {
        log.error(`Failed to parse Lavalink node file ${filePath}:`, err);
        return [];
    }
}
function loadNodesFromJsonEnv() {
    const raw = readEnv('LAVALINK_NODES_JSON');
    if (!raw)
        return [];
    try {
        return parseNodeArray(JSON.parse(raw), 'LAVALINK_NODES_JSON');
    }
    catch (err) {
        log.error('Failed to parse LAVALINK_NODES_JSON:', err);
        return [];
    }
}
/**
 * Supports numbered env vars:
 * LAVALINK_NODE_1_HOST, LAVALINK_NODE_1_PORT, LAVALINK_NODE_1_PASSWORD,
 * LAVALINK_NODE_1_SECURE, LAVALINK_NODE_1_NAME, LAVALINK_NODE_1_GROUP ...
 */
function loadNodesFromIndexedEnv() {
    const nodes = [];
    for (let i = 1; i <= 20; i++) {
        const host = readEnv(`LAVALINK_NODE_${i}_HOST`) || readEnv(`LAVALINK_NODE_${i}_URL`);
        if (!host)
            continue;
        const node = sanitizeNodeEntry({
            name: readEnv(`LAVALINK_NODE_${i}_NAME`) || `Lavalink-Node-${i}`,
            host,
            port: readEnv(`LAVALINK_NODE_${i}_PORT`),
            password: readEnv(`LAVALINK_NODE_${i}_PASSWORD`) || readEnv(`LAVALINK_NODE_${i}_AUTH`),
            secure: readEnv(`LAVALINK_NODE_${i}_SECURE`),
            group: readEnv(`LAVALINK_NODE_${i}_GROUP`),
        }, i - 1);
        if (node)
            nodes.push(node);
    }
    return nodes;
}
function ensureUniqueNames(nodes) {
    const seen = new Set();
    return nodes.map((node, idx) => {
        let name = node.name;
        if (seen.has(name)) {
            name = `${node.name}-${idx + 1}`;
            log.warn(`Duplicate node name "${node.name}" detected; renamed to "${name}".`);
        }
        seen.add(name);
        return { ...node, name };
    });
}
/**
 * Resolves 1–5+ Lavalink nodes in priority order:
 * 1. `LAVALINK_NODES_FILE` env var or `config/lavalink.nodes.json`
 * 2. `LAVALINK_NODES_JSON` env var
 * 3. Indexed env vars (`LAVALINK_NODE_1_HOST`, `LAVALINK_NODE_2_HOST`, ...)
 * 4. Legacy single-node env vars (`LAVALINK_HOST`, `LAVALINK_PORT`, ...)
 */
function loadLavalinkNodes() {
    const customFile = readEnv('LAVALINK_NODES_FILE');
    const defaultFile = path_1.default.resolve(process.cwd(), 'config', 'lavalink.nodes.json');
    const fromFile = loadNodesFromJsonFile(customFile || defaultFile);
    if (fromFile.length > 0)
        return ensureUniqueNames(fromFile);
    const fromJsonEnv = loadNodesFromJsonEnv();
    if (fromJsonEnv.length > 0)
        return ensureUniqueNames(fromJsonEnv);
    const fromIndexedEnv = loadNodesFromIndexedEnv();
    if (fromIndexedEnv.length > 0)
        return ensureUniqueNames(fromIndexedEnv);
    const rawHost = readEnv('LAVALINK_HOST') || '127.0.0.1';
    return ensureUniqueNames([
        {
            name: readEnv('LAVALINK_NAME') || 'Lavalink-Node-1',
            url: normalizeNodeAddress(rawHost, readEnv('LAVALINK_PORT')),
            auth: readEnv('LAVALINK_PASSWORD') || 'youshallnotpass',
            secure: parseBool(readEnv('LAVALINK_SECURE'), rawHost),
        },
    ]);
}
//# sourceMappingURL=nodes.js.map