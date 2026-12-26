import { SlashCommandBuilder, ChatInputCommandInteraction, MessageFlags } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from '../structures/Command';
import { emoji } from '../utils/emojis';
import { createSuccessEmbed, createErrorEmbed } from '../utils/embed';

export const LeaveCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('leave')
    .setDescription('Disconnect the bot from the voice channel'),
  voiceChannelRequired: true,
  sameVoiceChannelRequired: true,
  queueRequired: false,

  async execute(interaction: ChatInputCommandInteraction, client: MusicClient): Promise<void> {
    await interaction.deferReply(
      client.config.ephemeralReplies ? { flags: MessageFlags.Ephemeral } : undefined
    );

    const guildId = interaction.guildId!;
    const botVoiceId = interaction.guild?.members.me?.voice?.channelId;
    if (!client.queueManager.has(guildId) && !botVoiceId) {
      await interaction.editReply({ embeds: [createErrorEmbed('I am not in a voice channel.')] });
      return;
    }

    if (client.queueManager.has(guildId)) {
      await client.queueManager.destroy(guildId, 'User requested leave');
    } else {
      await client.lavalink.shoukaku.leaveVoiceChannel(guildId).catch(() => null);
    }

    await interaction.editReply({
      embeds: [createSuccessEmbed(`${emoji('stop')} Disconnected`)],
    });
  },
};
