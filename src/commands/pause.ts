import { SlashCommandBuilder, ChatInputCommandInteraction, MessageFlags } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from '../structures/Command';
import { emoji } from '../utils/emojis';
import { createSuccessEmbed, createErrorEmbed } from '../utils/embed';

export const PauseCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('pause')
    .setDescription('Pause playback'),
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

    if (queue.player.paused) {
      await interaction.editReply({ embeds: [createErrorEmbed('Playback is already paused.')] });
      return;
    }

    await queue.setPause(true);
    await interaction.editReply({ embeds: [createSuccessEmbed(`${emoji('pause')} Paused`)] });
  },
};
