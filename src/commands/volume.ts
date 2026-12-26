import { SlashCommandBuilder, ChatInputCommandInteraction, MessageFlags } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from '../structures/Command';
import { emoji } from '../utils/emojis';
import { createSuccessEmbed, createErrorEmbed } from '../utils/embed';

export const VolumeCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('volume')
    .setDescription('Set playback volume (1-100)')
    .addIntegerOption((option) =>
      option
        .setName('amount')
        .setDescription('Volume level from 1 to 100')
        .setMinValue(1)
        .setMaxValue(100)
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

    const volume = await queue.setVolume(interaction.options.getInteger('amount', true));
    await interaction.editReply({
      embeds: [createSuccessEmbed(`${emoji('volume')} Volume set to **${volume}%**`)],
    });
  },
};
