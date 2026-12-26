import { Interaction } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';

export async function onInteractionCreate(
  interaction: Interaction,
  client: MusicClient
): Promise<void> {
  if (interaction.isAutocomplete()) {
    await client.commandHandler.handleAutocomplete(interaction);
    return;
  }

  if (interaction.isChatInputCommand()) {
    await client.commandHandler.handle(interaction);
  }
}
