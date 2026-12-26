import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  MessageFlags,
  PermissionFlagsBits,
} from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from '../structures/Command';
import { syncApplicationCommands } from '../structures/CommandSync';
import { allCommands } from './index';
import { emoji } from '../utils/emojis';
import { createSuccessEmbed } from '../utils/embed';

export const SyncCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('sync')
    .setDescription('Sync slash commands (creates, updates, or deletes only what changed)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addBooleanOption((option) =>
      option
        .setName('dry_run')
        .setDescription('Preview changes without modifying Discord commands')
        .setRequired(false)
    ),
  voiceChannelRequired: false,
  sameVoiceChannelRequired: false,
  queueRequired: false,
  ownerOnly: true,

  async execute(interaction: ChatInputCommandInteraction, client: MusicClient): Promise<void> {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const dryRun = interaction.options.getBoolean('dry_run') ?? false;
    const report = await syncApplicationCommands(allCommands, {
      token: client.config.token,
      clientId: client.config.clientId,
      guildId: client.config.guildId,
      dryRun,
    });

    const lines = [
      `${emoji('success')} **Command sync ${dryRun ? '(dry run) ' : ''}done** (\`${report.scope}\`)`,
      `Added: \`${report.added.length}\` • Updated: \`${report.updated.length}\` • Removed: \`${report.removed.length}\` • Unchanged: \`${report.unchanged.length}\``,
    ];

    if (report.added.length) lines.push(`+ ${report.added.map((n) => `\`/${n}\``).join(' ')}`);
    if (report.updated.length) lines.push(`~ ${report.updated.map((n) => `\`/${n}\``).join(' ')}`);
    if (report.removed.length) lines.push(`- ${report.removed.map((n) => `\`/${n}\``).join(' ')}`);

    await interaction.editReply({
      embeds: [createSuccessEmbed(lines.join('\n'))],
    });
  },
};
