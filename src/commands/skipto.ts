import { SlashCommandBuilder, ChatInputCommandInteraction, MessageFlags } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from '../structures/Command';
import { emoji } from '../utils/emojis';
import { createSuccessEmbed, createErrorEmbed } from '../utils/embed';
import { escapeMarkdown, truncate } from '../utils/format';

export const SkipToCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('skipto')
    .setDescription('Jump directly to a position in the queue')
    .addIntegerOption((option) =>
      option
        .setName('position')
        .setDescription('Track number in the queue')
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

    if (!queue || position > queue.tracks.length) {
      await interaction.editReply({
        embeds: [createErrorEmbed(`Invalid position. Queue has **${queue?.tracks.length ?? 0}** upcoming track(s).`)],
      });
      return;
    }

    const target = await queue.skipTo(position);
    if (!target) {
      await interaction.editReply({ embeds: [createErrorEmbed('Could not skip to that track.')] });
      return;
    }

    await interaction.editReply({
      embeds: [
        createSuccessEmbed(
          `${emoji('skip')} Jumped to **${escapeMarkdown(truncate(target.title, 60))}**`
        ),
      ],
    });
  },
};
