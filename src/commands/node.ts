import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  MessageFlags,
  EmbedBuilder,
} from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from '../structures/Command';
import { BRAND } from '../utils/branding';
import { emoji } from '../utils/emojis';
import { formatUptime } from '../utils/format';

export const NodeCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('node')
    .setDescription('Show status and load across all configured Lavalink nodes'),
  voiceChannelRequired: false,
  sameVoiceChannelRequired: false,
  queueRequired: false,

  async execute(interaction: ChatInputCommandInteraction, client: MusicClient): Promise<void> {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const statuses = client.lavalink.getNodeStatuses();
    const connectedCount = statuses.filter((s) => s.state === 'CONNECTED').length;

    const lines = statuses.map((s) => {
      const icon =
        s.state === 'CONNECTED'
          ? emoji('node_on')
          : s.state === 'CONNECTING'
            ? emoji('node_warn')
            : emoji('node_off');

      const activeTag = s.active ? ' ★' : '';
      const header = `${icon} **${s.name}**${activeTag} \`${s.state}\`${s.group ? ` • \`${s.group}\`` : ''}`;
      if (s.state !== 'CONNECTED') {
        return `${header}\n\`${s.url}\``;
      }
      const pingPart = s.latencyMs !== null ? ` • Ping: \`${s.latencyMs}ms\`` : '';
      return (
        `${header}\n` +
        `Players: \`${s.playingPlayers}/${s.players}\` • CPU: \`${s.cpuLoad}%\` • ` +
        `RAM: \`${s.memoryUsedMb}/${s.memoryAllocatedMb}MB\`${pingPart} • Up: \`${formatUptime(s.uptimeMs)}\``
      );
    });

    const ytdlpStatus = !client.resolver.ytdlp.isAvailable()
      ? 'unavailable'
      : client.resolver.ytdlp.hasCookies()
        ? 'ready (cookies)'
        : 'ready';

    const embed = new EmbedBuilder()
      .setColor(connectedCount > 0 ? 0x2b2d31 : 0xed4245)
      .setDescription(lines.join('\n\n') || 'No Lavalink nodes configured.')
      .setFooter({
        text: `${connectedCount}/${statuses.length} online • Engine: ${client.config.defaultSearchEngine} • yt-dlp fallback: ${ytdlpStatus} • by ${BRAND.author}`,
      });

    await interaction.editReply({ embeds: [embed] });
  },
};
