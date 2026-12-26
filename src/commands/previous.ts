import { SlashCommandBuilder, ChatInputCommandInteraction, MessageFlags } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from '../structures/Command';
import { emoji } from '../utils/emojis';
import { createSuccessEmbed, createErrorEmbed } from '../utils/embed';
import { escapeMarkdown, truncate } from '../utils/format';

export const PreviousCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('previous')
    .setDescription('Play the previous track'),
  voiceChannelRequired: true,
  sameVoiceChannelRequired: true,
  queueRequired: true,

  async execute(interaction: ChatInputCommandInteraction, client: MusicClient): Promise<void> {
    await interaction.deferReply(
      client.config.ephemeralReplies ? { flags: MessageFlags.Ephemeral } : undefined
    );

    const queue = client.queueManager.get(interaction.guildId!);
    if (!queue?.previous) {
      await interaction.editReply({ embeds: [createErrorEmbed('No previous track available.')] });
      return;
    }

    const prev = await queue.playPrevious();
    if (!prev) {
      await interaction.editReply({ embeds: [createErrorEmbed('Could not replay previous track.')] });
      return;
    }

    await interaction.editReply({
      embeds: [
        createSuccessEmbed(
          `${emoji('previous')} Playing previous: **${escapeMarkdown(truncate(prev.title, 60))}**`
        ),
      ],
    });
  },
};
