import { AutocompleteInteraction, Collection, ChatInputCommandInteraction } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { Command } from './Command';
export declare class CommandHandler {
    readonly commands: Collection<string, Command>;
    private readonly client;
    constructor(client: MusicClient);
    register(command: Command): void;
    handleAutocomplete(interaction: AutocompleteInteraction): Promise<void>;
    private replyError;
    handle(interaction: ChatInputCommandInteraction): Promise<void>;
}
