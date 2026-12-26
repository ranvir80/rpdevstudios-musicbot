import { SlashCommandBuilder, ChatInputCommandInteraction, MessageFlags } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from '../structures/Command';
import { emoji } from '../utils/emojis';
import { createSuccessEmbed, createErrorEmbed } from '../utils/embed';
import { formatDuration, parseTimeToMs } from '../utils/format';

export const SeekCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('seek')
    .setDescription('Seek to a timestamp in the current track (e.g. 1:30 or 90s)')
    .addStringOption((option) =>
      option
        .setName('time')
        .setDescription('Timestamp like 1:30, 0:45, 90s, or 2m10s')
        .setRequired(true)
    ),
  voiceChannelRequired: true,
  sameVoiceChannelRequired: true,
  queueRequired: true,

  async execute(interaction: ChatInputCommandInteraction, client: MusicClient): Promise<void> {
    await interaction.deferReply(
      client.config.ephemeralReplies ? { flags: MessageFlags.Ephemeral } : undefined
    );

    const queue = client.queueManager.get(interaction.guildId!);
    if (!queue?.current) {
      await interaction.editReply({ embeds: [createErrorEmbed('Nothing is currently playing.')] });
      return;
    }

    if (queue.current.isStream) {
      await interaction.editReply({ embeds: [createErrorEmbed('Cannot seek in a live stream.')] });
      return;
    }

    const raw = interaction.options.getString('time', true);
    const ms = parseTimeToMs(raw);
    if (ms === null) {
      await interaction.editReply({
        embeds: [createErrorEmbed('Invalid time format. Use `1:30`, `90s`, or `2m10s`.')],
      });
      return;
    }

    const clamped = Math.min(ms, queue.current.length);
    const ok = await queue.seek(clamped);
    if (!ok) {
      await interaction.editReply({ embeds: [createErrorEmbed('Could not seek in that track.')] });
      return;
    }

    await interaction.editReply({
      embeds: [createSuccessEmbed(`${emoji('play')} Seeked to \`${formatDuration(clamped)}\``)],
    });
  },
};
