import {
  Player,
  TrackStartEvent,
  TrackEndEvent,
  TrackExceptionEvent,
  TrackStuckEvent,
  WebSocketClosedEvent,
} from 'shoukaku';
import type { Queue } from './Queue';

export class PlayerController {
  private readonly queue: Queue;
  private readonly player: Player;

  constructor(queue: Queue, player: Player) {
    this.queue = queue;
    this.player = player;
    this.bindEvents();
  }

  private bindEvents(): void {
    this.player.on('start', (data: TrackStartEvent) => {
      this.handleStart(data);
    });

    this.player.on('end', (data: TrackEndEvent) => {
      this.handleEnd(data);
    });

    this.player.on('exception', (data: TrackExceptionEvent) => {
      this.handleException(data);
    });

    this.player.on('stuck', (data: TrackStuckEvent) => {
      this.handleStuck(data);
    });

    this.player.on('closed', (data: WebSocketClosedEvent) => {
      this.handleClosed(data);
    });
  }

  private handleStart(data: TrackStartEvent): void {
    this.queue.onTrackStart(data);
  }

  private handleEnd(data: TrackEndEvent): void {
    if (data.reason === 'replaced' || data.reason === 'cleanup') {
      return;
    }

    if (data.reason === 'loadFailed') {
      void this.queue.onTrackError(
        new Error('Audio resource failed to load on Lavalink'),
        data.track?.encoded
      );
      return;
    }

    void this.queue.onTrackEnd(data.reason === 'stopped', data.track?.encoded);
  }

  private handleException(data: TrackExceptionEvent): void {
    const errorMsg = data.exception?.message || 'Unknown Lavalink playback error';
    const rawData = data as unknown as { track?: { encoded?: string } };
    void this.queue.onTrackError(
      new Error(`Playback exception (${data.exception?.severity || 'common'}): ${errorMsg}`),
      rawData.track?.encoded ?? this.player.track
    );
  }

  private handleStuck(data: TrackStuckEvent): void {
    void this.queue.onTrackStuck(data.thresholdMs, data.track?.encoded);
  }

  private handleClosed(data: WebSocketClosedEvent): void {
    this.queue.onVoiceClosed(data.code, data.reason, data.byRemote);
  }

  public unbindEvents(): void {
    this.player.removeAllListeners('start');
    this.player.removeAllListeners('end');
    this.player.removeAllListeners('exception');
    this.player.removeAllListeners('stuck');
    this.player.removeAllListeners('closed');
  }
}
