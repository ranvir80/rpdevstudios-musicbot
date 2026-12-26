import { SlashCommandBuilder, ChatInputCommandInteraction } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from '../structures/Command';
import { createQueueEmbed, createErrorEmbed } from '../utils/embed';

export const QueueCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('queue')
    .setDescription('Show the current track and upcoming queue')
    .addIntegerOption((option) =>
      option
        .setName('page')
        .setDescription('Page number')
        .setMinValue(1)
        .setRequired(false)
    ),
  voiceChannelRequired: false,
  sameVoiceChannelRequired: false,
  queueRequired: true,

  async execute(interaction: ChatInputCommandInteraction, client: MusicClient): Promise<void> {
    await interaction.deferReply();

    const queue = client.queueManager.get(interaction.guildId!);
    if (!queue || (!queue.current && queue.tracks.length === 0)) {
      await interaction.editReply({ embeds: [createErrorEmbed('Queue is empty.')] });
      return;
    }

    const page = interaction.options.getInteger('page') || 1;
    await interaction.editReply({
      embeds: [
        createQueueEmbed(
          queue.current,
          queue.tracks,
          page,
          10,
          queue.repeatMode,
          queue.autoplay
        ),
      ],
    });
  },
};
