import {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  SlashCommandBuilder,
  SlashCommandSubcommandsOnlyBuilder,
  SlashCommandOptionsOnlyBuilder,
} from 'discord.js';
import type { MusicClient } from '../client/MusicClient';

export type SlashCommandData =
  | SlashCommandBuilder
  | SlashCommandSubcommandsOnlyBuilder
  | SlashCommandOptionsOnlyBuilder
  | Omit<SlashCommandBuilder, 'addSubcommand' | 'addSubcommandGroup'>;

export interface Command {
  data: SlashCommandData;
  voiceChannelRequired?: boolean;
  sameVoiceChannelRequired?: boolean;
  queueRequired?: boolean;
  ownerOnly?: boolean;
  execute(interaction: ChatInputCommandInteraction, client: MusicClient): Promise<unknown>;
  autocomplete?(interaction: AutocompleteInteraction, client: MusicClient): Promise<void>;
}
