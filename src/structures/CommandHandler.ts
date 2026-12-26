import {
  AutocompleteInteraction,
  Collection,
  ChatInputCommandInteraction,
  GuildMember,
  MessageFlags,
  PermissionsBitField,
} from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from './Command';
import { createErrorEmbed } from '../utils/embed';
import { toUserError } from '../utils/errors';
import { createLogger } from '../utils/logger';

const log = createLogger('CommandHandler');

export class CommandHandler {
  public readonly commands: Collection<string, Command> = new Collection();
  private readonly client: MusicClient;

  constructor(client: MusicClient) {
    this.client = client;
  }

  public register(command: Command): void {
    this.commands.set(command.data.name, command);
  }

  public async handleAutocomplete(interaction: AutocompleteInteraction): Promise<void> {
    const command = this.commands.get(interaction.commandName);
    if (!command?.autocomplete) return;

    try {
      await command.autocomplete(interaction, this.client);
    } catch (error) {
      log.debug(`Autocomplete error for /${interaction.commandName}:`, error);
      await interaction.respond([]).catch(() => null);
    }
  }

  private async replyError(
    interaction: ChatInputCommandInteraction,
    message: string
  ): Promise<void> {
    const payload = { embeds: [createErrorEmbed(message)], flags: MessageFlags.Ephemeral } as const;
    if (interaction.deferred || interaction.replied) {
      await interaction.followUp(payload).catch(() => null);
    } else {
      await interaction.reply(payload).catch(() => null);
    }
  }

  public async handle(interaction: ChatInputCommandInteraction): Promise<void> {
    const command = this.commands.get(interaction.commandName);
    if (!command) return;

    if (!interaction.inGuild() || !interaction.guildId) {
      return this.replyError(interaction, 'This command can only be used in a server.');
    }

    if (command.ownerOnly) {
      const isOwner = this.client.config.ownerIds.includes(interaction.user.id);
      const isAdmin =
        interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator) ?? false;
      if (!isOwner && !(this.client.config.ownerIds.length === 0 && isAdmin)) {
        return this.replyError(interaction, 'You do not have permission to run this command.');
      }
    }

    const member = interaction.member as GuildMember;
    const botMember = interaction.guild?.members.me;

    if ((command.voiceChannelRequired ?? true) && !member.voice?.channelId) {
      return this.replyError(interaction, 'Join a voice channel first.');
    }

    if (
      (command.sameVoiceChannelRequired ?? true) &&
      botMember?.voice?.channelId &&
      member.voice?.channelId &&
      botMember.voice.channelId !== member.voice.channelId
    ) {
      return this.replyError(interaction, `Join <#${botMember.voice.channelId}> to use this.`);
    }

    if (command.queueRequired ?? false) {
      const queue = this.client.queueManager.get(interaction.guildId);
      if (!queue || (!queue.current && queue.tracks.length === 0)) {
        return this.replyError(interaction, 'Nothing is currently playing.');
      }
    }

    try {
      await command.execute(interaction, this.client);
    } catch (error) {
      log.error(`Error executing /${interaction.commandName}:`, error);
      await this.replyError(interaction, toUserError(error));
    }
  }
}
