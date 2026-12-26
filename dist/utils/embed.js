"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatTrackDuration = formatTrackDuration;
exports.createNowPlayingEmbed = createNowPlayingEmbed;
exports.createTrackAddedEmbed = createTrackAddedEmbed;
exports.createPlaylistAddedEmbed = createPlaylistAddedEmbed;
exports.createQueueEmbed = createQueueEmbed;
exports.createSuccessEmbed = createSuccessEmbed;
exports.createErrorEmbed = createErrorEmbed;
exports.createInfoEmbed = createInfoEmbed;
const discord_js_1 = require("discord.js");
const types_1 = require("../types");
const branding_1 = require("./branding");
const emojis_1 = require("./emojis");
const format_1 = require("./format");
/**
 * Clean, minimal Jockie Music–style palette (no button rows, no visual clutter).
 */
const COLOR = {
    NEUTRAL: 0x2b2d31, // Seamless Discord Dark embed
    SUCCESS: 0x2b2d31,
    ERROR: 0xed4245,
};
function isHttpUrl(value) {
    return typeof value === 'string' && /^https?:\/\//i.test(value);
}
function resolveArtworkUrl(track) {
    if (isHttpUrl(track.artworkUrl))
        return track.artworkUrl;
    if (track.identifier && (track.uri?.includes('youtube.com') || track.uri?.includes('youtu.be'))) {
        return `https://i.ytimg.com/vi/${track.identifier}/hqdefault.jpg`;
    }
    return null;
}
function formatTrackDuration(track) {
    return track.isStream ? 'LIVE' : (0, format_1.formatDuration)(track.length);
}
function isAutoplayRequester(requesterId) {
    return !requesterId || requesterId.toLowerCase() === 'autoplay';
}
function trackLink(text, uri, maxLength = 52) {
    const safe = (0, format_1.escapeMarkdown)((0, format_1.truncate)(text, maxLength));
    return isHttpUrl(uri) ? `[${safe}](<${uri}>)` : `**${safe}**`;
}
function createNowPlayingEmbed(track, queueLength = 0, repeatMode = types_1.RepeatMode.OFF, autoplay = false, volume = 100, paused = false) {
    const statusIcon = paused ? (0, emojis_1.emoji)('pause') : (0, emojis_1.sourceEmoji)(track.source || track.uri);
    const loopLabel = repeatMode === types_1.RepeatMode.TRACK ? 'Track' : repeatMode === types_1.RepeatMode.QUEUE ? 'Queue' : null;
    const fromAutoplay = isAutoplayRequester(track.requesterId);
    const metaParts = [
        `\`${formatTrackDuration(track)}\``,
        `${(0, emojis_1.emoji)('volume')} ${volume}%`,
    ];
    if (loopLabel) {
        metaParts.push(`${repeatMode === types_1.RepeatMode.TRACK ? (0, emojis_1.emoji)('loop_one') : (0, emojis_1.emoji)('loop')} ${loopLabel}`);
    }
    if (autoplay || fromAutoplay) {
        metaParts.push(`${(0, emojis_1.emoji)('autoplay')} Autoplay`);
    }
    if (queueLength > 0) {
        metaParts.push(`${(0, emojis_1.emoji)('queue')} ${queueLength} left`);
    }
    const lines = [
        `${statusIcon} **Now Playing**`,
        `${trackLink(track.title, track.uri, 64)} by **${(0, format_1.escapeMarkdown)((0, format_1.truncate)(track.author, 40))}**`,
        metaParts.join(' • '),
    ];
    // Never show redundant "Requested by Autoplay".
    if (!fromAutoplay) {
        const requester = track.requesterName
            ? (0, format_1.escapeMarkdown)(track.requesterName)
            : `<@${track.requesterId}>`;
        lines.push(`Requested by ${requester}`);
    }
    const embed = new discord_js_1.EmbedBuilder()
        .setColor(COLOR.NEUTRAL)
        .setDescription(lines.join('\n'))
        .setFooter({ text: branding_1.BRAND.footer });
    const artwork = resolveArtworkUrl(track);
    if (artwork)
        embed.setThumbnail(artwork);
    return embed;
}
function createTrackAddedEmbed(track, positionInQueue, startedImmediately = false) {
    const icon = (0, emojis_1.sourceEmoji)(track.source || track.uri);
    const suffix = startedImmediately
        ? ''
        : ` • **#${positionInQueue}**`;
    return new discord_js_1.EmbedBuilder()
        .setColor(COLOR.NEUTRAL)
        .setDescription(`${icon} ${startedImmediately ? 'Playing' : 'Queued'} ${trackLink(track.title, track.uri, 54)} ` +
        `\`[${formatTrackDuration(track)}]\`${suffix}`);
}
function createPlaylistAddedEmbed(playlistName, trackCount, totalDurationMs, droppedCount = 0, source) {
    const icon = (0, emojis_1.sourceEmoji)(source);
    const droppedNote = droppedCount > 0 ? ` *(${droppedCount} skipped: queue limit)*` : '';
    return new discord_js_1.EmbedBuilder()
        .setColor(COLOR.NEUTRAL)
        .setDescription(`${icon} Queued **${trackCount}** tracks from **${(0, format_1.escapeMarkdown)((0, format_1.truncate)(playlistName, 60))}** ` +
        `\`[${(0, format_1.formatDuration)(totalDurationMs)}]\`${droppedNote}`);
}
function createQueueEmbed(current, tracks, page, pageSize = 10, repeatMode = types_1.RepeatMode.OFF, autoplay = false) {
    const totalTracks = tracks.length;
    const totalPages = Math.max(1, Math.ceil(totalTracks / pageSize));
    const currentPage = Math.min(Math.max(1, page), totalPages);
    const startIdx = (currentPage - 1) * pageSize;
    const pageTracks = tracks.slice(startIdx, startIdx + pageSize);
    const totalDuration = tracks.reduce((acc, t) => acc + (t.length > 0 ? t.length : 0), 0) +
        (current && current.length > 0 ? current.length : 0);
    const lines = [];
    if (current) {
        lines.push(`${(0, emojis_1.sourceEmoji)(current.source || current.uri)} **Playing:** ${trackLink(current.title, current.uri, 46)} \`[${formatTrackDuration(current)}]\``);
        lines.push('');
    }
    if (pageTracks.length === 0) {
        lines.push(autoplay ? '*Queue is empty — autoplay is on.*' : '*Queue is empty.*');
    }
    else {
        pageTracks.forEach((track, idx) => {
            const pos = startIdx + idx + 1;
            lines.push(`\`${pos}.\` ${trackLink(track.title, track.uri, 44)} \`[${formatTrackDuration(track)}]\``);
        });
    }
    const loopText = repeatMode === types_1.RepeatMode.TRACK ? 'Track' : repeatMode === types_1.RepeatMode.QUEUE ? 'Queue' : 'Off';
    return new discord_js_1.EmbedBuilder()
        .setColor(COLOR.NEUTRAL)
        .setDescription(lines.join('\n'))
        .setFooter({
        text: `Page ${currentPage}/${totalPages} • ${totalTracks + (current ? 1 : 0)} tracks • ${(0, format_1.formatDuration)(totalDuration)} • Loop: ${loopText}${autoplay ? ' • Autoplay' : ''} • by ${branding_1.BRAND.author}`,
    });
}
function createSuccessEmbed(message) {
    return new discord_js_1.EmbedBuilder()
        .setColor(COLOR.SUCCESS)
        .setDescription(message);
}
function createErrorEmbed(message) {
    return new discord_js_1.EmbedBuilder()
        .setColor(COLOR.ERROR)
        .setDescription(`${(0, emojis_1.emoji)('error')} ${message}`);
}
function createInfoEmbed(message) {
    return new discord_js_1.EmbedBuilder()
        .setColor(COLOR.NEUTRAL)
        .setDescription(`${(0, emojis_1.emoji)('info')} ${message}`);
}
//# sourceMappingURL=embed.js.map