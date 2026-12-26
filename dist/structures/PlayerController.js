"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PlayerController = void 0;
class PlayerController {
    queue;
    player;
    constructor(queue, player) {
        this.queue = queue;
        this.player = player;
        this.bindEvents();
    }
    bindEvents() {
        this.player.on('start', (data) => {
            this.handleStart(data);
        });
        this.player.on('end', (data) => {
            this.handleEnd(data);
        });
        this.player.on('exception', (data) => {
            this.handleException(data);
        });
        this.player.on('stuck', (data) => {
            this.handleStuck(data);
        });
        this.player.on('closed', (data) => {
            this.handleClosed(data);
        });
    }
    handleStart(data) {
        this.queue.onTrackStart(data);
    }
    handleEnd(data) {
        if (data.reason === 'replaced' || data.reason === 'cleanup') {
            return;
        }
        if (data.reason === 'loadFailed') {
            void this.queue.onTrackError(new Error('Audio resource failed to load on Lavalink'), data.track?.encoded);
            return;
        }
        void this.queue.onTrackEnd(data.reason === 'stopped', data.track?.encoded);
    }
    handleException(data) {
        const errorMsg = data.exception?.message || 'Unknown Lavalink playback error';
        const rawData = data;
        void this.queue.onTrackError(new Error(`Playback exception (${data.exception?.severity || 'common'}): ${errorMsg}`), rawData.track?.encoded ?? this.player.track);
    }
    handleStuck(data) {
        void this.queue.onTrackStuck(data.thresholdMs, data.track?.encoded);
    }
    handleClosed(data) {
        this.queue.onVoiceClosed(data.code, data.reason, data.byRemote);
    }
    unbindEvents() {
        this.player.removeAllListeners('start');
        this.player.removeAllListeners('end');
        this.player.removeAllListeners('exception');
        this.player.removeAllListeners('stuck');
        this.player.removeAllListeners('closed');
    }
}
exports.PlayerController = PlayerController;
//# sourceMappingURL=PlayerController.js.map