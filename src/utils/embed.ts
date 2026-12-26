import { EmbedBuilder } from 'discord.js';
import { CompactTrack, RepeatMode } from '../types';
import { BRAND } from './branding';
import { emoji, sourceEmoji } from './emojis';
import { escapeMarkdown, formatDuration, truncate } from './format';

/**
 * Clean, minimal Jockie Music–style palette (no button rows, no visual clutter).
 */
const COLOR = {
  NEUTRAL: 0x2b2d31, // Seamless Discord Dark embed
  SUCCESS: 0x2b2d31,
  ERROR: 0xed4245,
};

function isHttpUrl(value?: string): value is string {
  return typeof value === 'string' && /^https?:\/\//i.test(value);
}

function resolveArtworkUrl(track: CompactTrack): string | null {
  if (isHttpUrl(track.artworkUrl)) return track.artworkUrl;
  if (track.identifier && (track.uri?.includes('youtube.com') || track.uri?.includes('youtu.be'))) {
    return `https://i.ytimg.com/vi/${track.identifier}/hqdefault.jpg`;
  }
  return null;
}

export function formatTrackDuration(track: CompactTrack): string {
  return track.isStream ? 'LIVE' : formatDuration(track.length);
}

function isAutoplayRequester(requesterId?: string): boolean {
  return !requesterId || requesterId.toLowerCase() === 'autoplay';
}

function trackLink(text: string, uri: string | undefined, maxLength = 52): string {
  const safe = escapeMarkdown(truncate(text, maxLength));
  return isHttpUrl(uri) ? `[${safe}](<${uri}>)` : `**${safe}**`;
}

export function createNowPlayingEmbed(
  track: CompactTrack,
  queueLength = 0,
  repeatMode = RepeatMode.OFF,
  autoplay = false,
  volume = 100,
  paused = false
): EmbedBuilder {
  const statusIcon = paused ? emoji('pause') : sourceEmoji(track.source || track.uri);
  const loopLabel =
    repeatMode === RepeatMode.TRACK ? 'Track' : repeatMode === RepeatMode.QUEUE ? 'Queue' : null;
  const fromAutoplay = isAutoplayRequester(track.requesterId);

  const metaParts: string[] = [
    `\`${formatTrackDuration(track)}\``,
    `${emoji('volume')} ${volume}%`,
  ];
  if (loopLabel) {
    metaParts.push(`${repeatMode === RepeatMode.TRACK ? emoji('loop_one') : emoji('loop')} ${loopLabel}`);
  }
  if (autoplay || fromAutoplay) {
    metaParts.push(`${emoji('autoplay')} Autoplay`);
  }
  if (queueLength > 0) {
    metaParts.push(`${emoji('queue')} ${queueLength} left`);
  }

  const lines: string[] = [
    `${statusIcon} **Now Playing**`,
    `${trackLink(track.title, track.uri, 64)} by **${escapeMarkdown(truncate(track.author, 40))}**`,
    metaParts.join(' • '),
  ];

  // Never show redundant "Requested by Autoplay".
  if (!fromAutoplay) {
    const requester = track.requesterName
      ? escapeMarkdown(track.requesterName)
      : `<@${track.requesterId}>`;
    lines.push(`Requested by ${requester}`);
  }

  const embed = new EmbedBuilder()
    .setColor(COLOR.NEUTRAL)
    .setDescription(lines.join('\n'))
    .setFooter({ text: BRAND.footer });

  const artwork = resolveArtworkUrl(track);
  if (artwork) embed.setThumbnail(artwork);

  return embed;
}

export function createTrackAddedEmbed(
  track: CompactTrack,
  positionInQueue: number,
  startedImmediately = false
): EmbedBuilder {
  const icon = sourceEmoji(track.source || track.uri);
  const suffix = startedImmediately
    ? ''
    : ` • **#${positionInQueue}**`;

  return new EmbedBuilder()
    .setColor(COLOR.NEUTRAL)
    .setDescription(
      `${icon} ${startedImmediately ? 'Playing' : 'Queued'} ${trackLink(track.title, track.uri, 54)} ` +
      `\`[${formatTrackDuration(track)}]\`${suffix}`
    );
}

export function createPlaylistAddedEmbed(
  playlistName: string,
  trackCount: number,
  totalDurationMs: number,
  droppedCount = 0,
  source?: string
): EmbedBuilder {
  const icon = sourceEmoji(source);
  const droppedNote = droppedCount > 0 ? ` *(${droppedCount} skipped: queue limit)*` : '';
  return new EmbedBuilder()
    .setColor(COLOR.NEUTRAL)
    .setDescription(
      `${icon} Queued **${trackCount}** tracks from **${escapeMarkdown(truncate(playlistName, 60))}** ` +
      `\`[${formatDuration(totalDurationMs)}]\`${droppedNote}`
    );
}

export function createQueueEmbed(
  current: CompactTrack | null,
  tracks: CompactTrack[],
  page: number,
  pageSize = 10,
  repeatMode = RepeatMode.OFF,
  autoplay = false
): EmbedBuilder {
  const totalTracks = tracks.length;
  const totalPages = Math.max(1, Math.ceil(totalTracks / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);

  const startIdx = (currentPage - 1) * pageSize;
  const pageTracks = tracks.slice(startIdx, startIdx + pageSize);

  const totalDuration =
    tracks.reduce((acc, t) => acc + (t.length > 0 ? t.length : 0), 0) +
    (current && current.length > 0 ? current.length : 0);

  const lines: string[] = [];

  if (current) {
    lines.push(
      `${sourceEmoji(current.source || current.uri)} **Playing:** ${trackLink(current.title, current.uri, 46)} \`[${formatTrackDuration(current)}]\``
    );
    lines.push('');
  }

  if (pageTracks.length === 0) {
    lines.push(autoplay ? '*Queue is empty — autoplay is on.*' : '*Queue is empty.*');
  } else {
    pageTracks.forEach((track, idx) => {
      const pos = startIdx + idx + 1;
      lines.push(
        `\`${pos}.\` ${trackLink(track.title, track.uri, 44)} \`[${formatTrackDuration(track)}]\``
      );
    });
  }

  const loopText =
    repeatMode === RepeatMode.TRACK ? 'Track' : repeatMode === RepeatMode.QUEUE ? 'Queue' : 'Off';

  return new EmbedBuilder()
    .setColor(COLOR.NEUTRAL)
    .setDescription(lines.join('\n'))
    .setFooter({
      text: `Page ${currentPage}/${totalPages} • ${totalTracks + (current ? 1 : 0)} tracks • ${formatDuration(totalDuration)} • Loop: ${loopText}${autoplay ? ' • Autoplay' : ''} • by ${BRAND.author}`,
    });
}

export function createSuccessEmbed(message: string): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(COLOR.SUCCESS)
    .setDescription(message);
}

export function createErrorEmbed(message: string): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(COLOR.ERROR)
    .setDescription(`${emoji('error')} ${message}`);
}

export function createInfoEmbed(message: string): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(COLOR.NEUTRAL)
    .setDescription(`${emoji('info')} ${message}`);
}
