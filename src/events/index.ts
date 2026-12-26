import { Events } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { onReady } from './ready';
import { onInteractionCreate } from './interactionCreate';
import { onVoiceStateUpdate } from './voiceStateUpdate';
import { setupErrorHandling } from './error';
import { createLogger } from '../utils/logger';

const log = createLogger('Events');

export function registerEvents(client: MusicClient): void {
  setupErrorHandling(client);

  client.once(Events.ClientReady, () => {
    onReady(client);
  });

  client.on(Events.InteractionCreate, (interaction) => {
    void onInteractionCreate(interaction, client);
  });

  client.on(Events.VoiceStateUpdate, (oldState, newState) => {
    void onVoiceStateUpdate(oldState, newState, client);
  });

  // Clean up orphaned queues/players when the bot is removed from a guild.
  client.on(Events.GuildDelete, (guild) => {
    if (!client.queueManager.has(guild.id)) return;
    void client.queueManager.destroy(guild.id, 'Removed from guild').catch(() => null);
  });

  // Log (but do not tear down) transient guild outages.
  client.on(Events.GuildUnavailable, (guild) => {
    log.warn(`Guild ${guild.id} is temporarily unavailable.`);
  });
}
