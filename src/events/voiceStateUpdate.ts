import { VoiceState, StageChannel } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
import { createLogger } from '../utils/logger';

const log = createLogger('VoiceState');

export async function onVoiceStateUpdate(
  oldState: VoiceState,
  newState: VoiceState,
  client: MusicClient
): Promise<void> {
  const guildId = newState.guild.id || oldState.guild.id;
  const queue = client.queueManager.get(guildId);
  const botId = client.user?.id;

  if (!botId) return;

  // 1. Bot's own voice state changes
  if (newState.member?.id === botId || oldState.member?.id === botId) {
    if (oldState.channelId && !newState.channelId) {
      log.info(`Disconnected from channel ${oldState.channelId} in guild ${guildId}`);
      if (queue) {
        await client.queueManager.destroy(guildId, 'Disconnected from voice channel');
      }
      return;
    }

    if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
      log.info(`Moved from ${oldState.channelId} to ${newState.channelId} in guild ${guildId}`);
      if (queue) {
        queue.voiceChannelId = newState.channelId;
        await client.queueManager.handleStageChannel(guildId, newState.channelId);
        await client.queueManager.checkEmptyChannel(guildId, newState.channelId);
      }
      return;
    }

    if (newState.channel instanceof StageChannel && newState.suppress && newState.channelId) {
      await client.queueManager.handleStageChannel(guildId, newState.channelId);
      return;
    }
  }

  // 2. Empty channel countdown check
  if (!queue?.voiceChannelId) return;

  if (
    oldState.channelId === queue.voiceChannelId ||
    newState.channelId === queue.voiceChannelId
  ) {
    await client.queueManager.checkEmptyChannel(guildId, queue.voiceChannelId);
  }
}
