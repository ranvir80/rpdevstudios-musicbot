import { SlashCommandBuilder, ChatInputCommandInteraction, MessageFlags } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from '../structures/Command';
import { emoji } from '../utils/emojis';
import { createSuccessEmbed, createErrorEmbed } from '../utils/embed';
import { escapeMarkdown, truncate } from '../utils/format';

export const SkipCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('skip')
    .setDescription('Skip the current track'),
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

    const skipped = await queue.skip();
    if (!skipped) {
      await interaction.editReply({ embeds: [createErrorEmbed('Could not skip track.')] });
      return;
    }

    await interaction.editReply({
      embeds: [createSuccessEmbed(`${emoji('skip')} Skipped **${escapeMarkdown(truncate(skipped.title, 60))}**`)],
    });
  },
};
