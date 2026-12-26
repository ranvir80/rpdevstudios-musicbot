import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  MessageFlags,
} from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from '../structures/Command';
import { BRAND } from '../utils/branding';
import { emoji } from '../utils/emojis';

export const HelpCommand: Command = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Show all music commands'),
  voiceChannelRequired: false,
  sameVoiceChannelRequired: false,
  queueRequired: false,

  async execute(interaction: ChatInputCommandInteraction, _client: MusicClient): Promise<void> {
    const embed = new EmbedBuilder()
      .setColor(0x2b2d31)
      .setDescription(
        [
          `${emoji('music')} **Playback**`,
          '`/play <query> [engine]` `/pause` `/resume` `/skip` `/skipto <pos>` `/previous` `/seek <time>` `/stop` `/leave`',
          '',
          `${emoji('queue')} **Queue & Modes**`,
          '`/queue [page]` `/nowplaying` `/shuffle` `/loop <mode>` `/autoplay [mode]` `/remove <pos>` `/clear` `/volume <1-100>`',
          '',
          `${emoji('info')} **System**`,
          '`/node` `/sync [dry_run]` `/help`',
          '',
          `Built by [**${BRAND.author}**](<${BRAND.website}>)`,
        ].join('\n')
      )
      .setFooter({ text: BRAND.footer });

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
};
