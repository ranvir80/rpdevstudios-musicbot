import { SlashCommandBuilder, ChatInputCommandInteraction, MessageFlags } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from '../structures/Command';
import { RepeatMode } from '../types';
import { emoji } from '../utils/emojis';
import { createSuccessEmbed, createErrorEmbed } from '../utils/embed';

export const LoopCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('loop')
    .setDescription('Set loop mode for the current track or entire queue')
    .addStringOption((option) =>
      option
        .setName('mode')
        .setDescription('Loop mode')
        .setRequired(true)
        .addChoices(
          { name: 'Off', value: RepeatMode.OFF },
          { name: 'Track', value: RepeatMode.TRACK },
          { name: 'Queue', value: RepeatMode.QUEUE }
        )
    ),
  voiceChannelRequired: true,
  sameVoiceChannelRequired: true,
  queueRequired: true,

  async execute(interaction: ChatInputCommandInteraction, client: MusicClient): Promise<void> {
    await interaction.deferReply(
      client.config.ephemeralReplies ? { flags: MessageFlags.Ephemeral } : undefined
    );

    const queue = client.queueManager.get(interaction.guildId!);
    if (!queue) {
      await interaction.editReply({ embeds: [createErrorEmbed('Nothing is currently playing.')] });
      return;
    }

    const mode = interaction.options.getString('mode', true) as RepeatMode;
    queue.setRepeatMode(mode);

    const icon = mode === RepeatMode.TRACK ? emoji('loop_one') : emoji('loop');
    const label =
      mode === RepeatMode.TRACK ? 'Track' : mode === RepeatMode.QUEUE ? 'Queue' : 'Off';

    await interaction.editReply({
      embeds: [createSuccessEmbed(`${icon} Loop set to **${label}**`)],
    });
  },
};
