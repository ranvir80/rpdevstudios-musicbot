"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.emoji = emoji;
exports.sourceEmoji = sourceEmoji;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
/**
 * Clean minimal Unicode fallbacks used until you upload the PNG icons from
 * `assets/emojis/` to the Discord Developer Portal and put their IDs into
 * `config/emojis.json`.
 */
const FALLBACK_EMOJIS = {
    youtube: '▶',
    spotify: '●',
    soundcloud: '☁',
    music: '♪',
    play: '▶',
    pause: '⏸',
    skip: '⏭',
    previous: '⏮',
    stop: '⏹',
    shuffle: '⇄',
    loop: '↻',
    loop_one: '↺',
    volume: '♪',
    queue: '≡',
    autoplay: '✦',
    search: '⌕',
    success: '✓',
    error: '✕',
    info: 'ℹ',
    warning: '!',
    loading: '…',
    node_on: '🟢',
    node_warn: '🟡',
    node_off: '🔴',
};
function loadEmojiOverrides() {
    const candidates = [
        process.env.EMOJIS_FILE?.trim(),
        path_1.default.resolve(process.cwd(), 'config', 'emojis.json'),
    ].filter(Boolean);
    for (const filePath of candidates) {
        if (!fs_1.default.existsSync(filePath))
            continue;
        try {
            const parsed = JSON.parse(fs_1.default.readFileSync(filePath, 'utf8'));
            const result = {};
            for (const key of Object.keys(FALLBACK_EMOJIS)) {
                const raw = parsed[key];
                if (typeof raw === 'string' && raw.trim().length > 0) {
                    const val = raw.trim();
                    // Allow either a full Discord emoji string (`<:name:123>`) or just the numeric ID.
                    result[key] = /^\d{15,22}$/.test(val) ? `<:${key}:${val}>` : val;
                }
            }
            return result;
        }
        catch {
            // Ignore malformed file and fall back cleanly.
        }
    }
    return {};
}
const CUSTOM_EMOJIS = loadEmojiOverrides();
function emoji(key) {
    return CUSTOM_EMOJIS[key] ?? FALLBACK_EMOJIS[key];
}
function sourceEmoji(sourceOrUri) {
    const s = (sourceOrUri ?? '').toLowerCase();
    if (s.includes('spotify'))
        return emoji('spotify');
    if (s.includes('soundcloud') || s.includes('snd.sc'))
        return emoji('soundcloud');
    if (s.includes('youtube') || s.includes('youtu.be') || s.includes('ytmusic')) {
        return emoji('youtube');
    }
    return emoji('music');
}
//# sourceMappingURL=emojis.js.map