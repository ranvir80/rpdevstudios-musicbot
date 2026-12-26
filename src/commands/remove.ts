import { SlashCommandBuilder, ChatInputCommandInteraction, MessageFlags } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from '../structures/Command';
import { emoji } from '../utils/emojis';
import { createSuccessEmbed, createErrorEmbed } from '../utils/embed';
import { escapeMarkdown, truncate } from '../utils/format';

export const RemoveCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('remove')
    .setDescription('Remove a track from the queue by position')
    .addIntegerOption((option) =>
      option
        .setName('position')
        .setDescription('Position in the queue')
        .setMinValue(1)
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
    const position = interaction.options.getInteger('position', true);
    const removed = queue?.removeAt(position);

    if (!removed) {
      await interaction.editReply({
        embeds: [createErrorEmbed(`Invalid position. Queue has **${queue?.tracks.length ?? 0}** upcoming track(s).`)],
      });
      return;
    }

    await interaction.editReply({
      embeds: [
        createSuccessEmbed(
          `${emoji('success')} Removed **${escapeMarkdown(truncate(removed.title, 60))}**`
        ),
      ],
    });
  },
};
