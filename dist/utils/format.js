"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatDuration = formatDuration;
exports.formatUptime = formatUptime;
exports.parseTimeToMs = parseTimeToMs;
exports.truncate = truncate;
exports.escapeMarkdown = escapeMarkdown;
/**
 * Formats milliseconds into human-readable duration (MM:SS or HH:MM:SS).
 */
function formatDuration(ms) {
    if (!Number.isFinite(ms) || ms <= 0) {
        return '0:00';
    }
    const seconds = Math.floor((ms / 1000) % 60);
    const minutes = Math.floor((ms / (1000 * 60)) % 60);
    const hours = Math.floor(ms / (1000 * 60 * 60));
    const paddedSeconds = seconds.toString().padStart(2, '0');
    const paddedMinutes = minutes.toString().padStart(2, '0');
    if (hours > 0) {
        return `${hours}:${paddedMinutes}:${paddedSeconds}`;
    }
    return `${minutes}:${paddedSeconds}`;
}
/**
 * Formats milliseconds into compact uptime string (e.g. "2d 4h 12m").
 */
function formatUptime(ms) {
    if (!Number.isFinite(ms) || ms <= 0)
        return '0s';
    const totalSec = Math.floor(ms / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;
    const parts = [];
    if (days > 0)
        parts.push(`${days}d`);
    if (hours > 0)
        parts.push(`${hours}h`);
    if (minutes > 0)
        parts.push(`${minutes}m`);
    if (parts.length === 0)
        parts.push(`${seconds}s`);
    return parts.join(' ');
}
/**
 * Parses a time string (`1:30`, `1:02:15`, `90`, `90s`, `2m30s`) into milliseconds.
 * Returns null if the input is invalid.
 */
function parseTimeToMs(input) {
    const raw = input.trim().toLowerCase();
    if (!raw)
        return null;
    // Colon format: mm:ss or hh:mm:ss
    if (/^\d{1,2}(:\d{1,2}){1,2}$/.test(raw)) {
        const parts = raw.split(':').map((p) => Number.parseInt(p, 10));
        if (parts.some((n) => !Number.isFinite(n) || n < 0))
            return null;
        if (parts.length === 2) {
            if (parts[1] >= 60)
                return null;
            return (parts[0] * 60 + parts[1]) * 1000;
        }
        if (parts[1] >= 60 || parts[2] >= 60)
            return null;
        return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
    }
    // Unit format: 1h2m30s, 90s, 2m
    const unitRegex = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/;
    const match = raw.match(unitRegex);
    if (match && (match[1] || match[2] || match[3])) {
        const h = Number.parseInt(match[1] || '0', 10);
        const m = Number.parseInt(match[2] || '0', 10);
        const s = Number.parseInt(match[3] || '0', 10);
        return (h * 3600 + m * 60 + s) * 1000;
    }
    return null;
}
/**
 * Truncates text with an ellipsis if it exceeds maxLength.
 */
function truncate(text, maxLength = 50) {
    if (!text)
        return '';
    if (text.length <= maxLength)
        return text;
    return `${text.slice(0, maxLength - 1)}…`;
}
/**
 * Escapes Discord markdown control characters so track titles/authors cannot
 * break embed formatting.
 */
function escapeMarkdown(text) {
    if (!text)
        return '';
    return text.replace(/([\\*_~`|>\[\]])/g, '\\$1');
}
//# sourceMappingURL=format.js.map