import { SlashCommandBuilder, ChatInputCommandInteraction, MessageFlags } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from '../structures/Command';
import { emoji } from '../utils/emojis';
import { createSuccessEmbed, createErrorEmbed } from '../utils/embed';

export const ClearCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('clear')
    .setDescription('Clear all upcoming tracks from the queue'),
  voiceChannelRequired: true,
  sameVoiceChannelRequired: true,
  queueRequired: true,

  async execute(interaction: ChatInputCommandInteraction, client: MusicClient): Promise<void> {
    await interaction.deferReply(
      client.config.ephemeralReplies ? { flags: MessageFlags.Ephemeral } : undefined
    );

    const queue = client.queueManager.get(interaction.guildId!);
    if (!queue || queue.tracks.length === 0) {
      await interaction.editReply({ embeds: [createErrorEmbed('No upcoming tracks to clear.')] });
      return;
    }

    const removed = queue.clearUpcoming();
    await interaction.editReply({
      embeds: [createSuccessEmbed(`${emoji('queue')} Cleared **${removed}** track(s) from the queue`)],
    });
  },
};
