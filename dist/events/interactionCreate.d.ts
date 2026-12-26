import { Interaction } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
export declare function onInteractionCreate(interaction: Interaction, client: MusicClient): Promise<void>;
