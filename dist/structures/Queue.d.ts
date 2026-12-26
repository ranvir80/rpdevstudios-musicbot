import { Player } from 'shoukaku';
import type { MusicClient } from '../client/MusicClient';
import { CompactTrack, PlayerState, RepeatMode } from '../types';
export interface QueueConstructOptions {
    guildId: string;
    textChannelId: string;
    voiceChannelId: string;
    player: Player;
    client: MusicClient;
}
export declare class Queue {
    readonly guildId: string;
    textChannelId: string;
    voiceChannelId: string;
    readonly player: Player;
    readonly client: MusicClient;
    tracks: CompactTrack[];
    current: CompactTrack | null;
    previous: CompactTrack | null;
    state: PlayerState;
    repeatMode: RepeatMode;
    autoplay: boolean;
    volume: number;
    private readonly history;
    private static readonly MAX_HISTORY_SIZE;
    private readonly controller;
    private nowPlayingMessage;
    private npSendChain;
    private inactivityTimeout;
    private emptyChannelTimeout;
    private stuckWatchdog;
    private lastWatchdogPos;
    private lastWatchdogTrack;
    private watchdogStaleTicks;
    private isDestroyed;
    private isAdvancing;
    private pendingAdvance;
    private isProcessingAutoplay;
    private lastErrorAt;
    constructor(options: QueueConstructOptions);
    private addToHistory;
    /**
     * Enqueues tracks subject to MAX_QUEUE_SIZE. Returns `{ added, position, startedImmediately }`.
     */
    enqueue(input: CompactTrack | CompactTrack[], playImmediately?: boolean): {
        added: number;
        dropped: number;
        position: number;
        startedImmediately: boolean;
    };
    /**
     * Race-free playback driver: if another transition triggers while `play()` is
     * running, `pendingAdvance` ensures it runs immediately afterward instead of being dropped.
     */
    play(): Promise<void>;
    private playNext;
    private goIdle;
    private handlePlaybackError;
    skip(): Promise<CompactTrack | null>;
    skipTo(position: number): Promise<CompactTrack | null>;
    playPrevious(): Promise<CompactTrack | null>;
    removeAt(position: number): CompactTrack | null;
    clearUpcoming(): number;
    seek(positionMs: number): Promise<boolean>;
    stop(): Promise<void>;
    setPause(paused: boolean): Promise<void>;
    setVolume(volume: number): Promise<number>;
    setRepeatMode(mode: RepeatMode): RepeatMode;
    shuffle(): boolean;
    private resolveAutoplay;
    onTrackStart(_data: any): void;
    /**
     * Watchdog for public Lavalink nodes that occasionally freeze without firing `end`.
     * Checks every 10s with conservative thresholds so slow updates or initial buffering
     * never falsely skip a playing song.
     */
    private startStuckWatchdog;
    private stopStuckWatchdog;
    onTrackEnd(stopped: boolean, encoded?: string | null): void;
    onTrackError(error: Error, encoded?: string | null): Promise<void>;
    onTrackStuck(thresholdMs: number, encoded?: string | null): Promise<void>;
    onVoiceClosed(code: number, reason: string, byRemote: boolean): void;
    startInactivityTimer(): void;
    cancelInactivityTimer(): void;
    startEmptyChannelCountdown(): void;
    cancelEmptyChannelCountdown(): void;
    private getTextChannel;
    sendNowPlayingMessage(): Promise<void>;
    private cleanupNowPlayingMessage;
    private sendChannelEmbed;
    destroy(): Promise<void>;
}
