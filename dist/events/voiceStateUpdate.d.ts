import { VoiceState } from 'discord.js';
import type { MusicClient } from '../client/MusicClient';
export declare function onVoiceStateUpdate(oldState: VoiceState, newState: VoiceState, client: MusicClient): Promise<void>;
