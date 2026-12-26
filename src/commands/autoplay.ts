import { SlashCommandBuilder, ChatInputCommandInteraction, MessageFlags } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from '../structures/Command';
import { emoji } from '../utils/emojis';
import { createSuccessEmbed, createErrorEmbed } from '../utils/embed';

export const AutoplayCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('autoplay')
    .setDescription('Toggle automatic similar track recommendations')
    .addStringOption((option) =>
      option
        .setName('mode')
        .setDescription('Leave empty to toggle, or choose On / Off')
        .setRequired(false)
        .addChoices(
          { name: 'On', value: 'on' },
          { name: 'Off', value: 'off' }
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

    const mode = interaction.options.getString('mode');
    const enabled = mode ? mode === 'on' : !queue.autoplay;
    queue.autoplay = enabled;

    await interaction.editReply({
      embeds: [
        createSuccessEmbed(
          `${emoji('autoplay')} Autoplay **${enabled ? 'enabled' : 'disabled'}**`
        ),
      ],
    });
  },
};
