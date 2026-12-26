import { SlashCommandBuilder, ChatInputCommandInteraction } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from '../structures/Command';
import { createNowPlayingEmbed, createErrorEmbed } from '../utils/embed';

export const NowPlayingCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('nowplaying')
    .setDescription('Show the currently playing track'),
  voiceChannelRequired: false,
  sameVoiceChannelRequired: false,
  queueRequired: true,

  async execute(interaction: ChatInputCommandInteraction, client: MusicClient): Promise<void> {
    await interaction.deferReply();

    const queue = client.queueManager.get(interaction.guildId!);
    if (!queue?.current) {
      await interaction.editReply({ embeds: [createErrorEmbed('Nothing is currently playing.')] });
      return;
    }

    await interaction.editReply({
      embeds: [
        createNowPlayingEmbed(
          queue.current,
          queue.tracks.length,
          queue.repeatMode,
          queue.autoplay,
          queue.volume,
          queue.player.paused
        ),
      ],
    });
  },
};
