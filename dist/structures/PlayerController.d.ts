import { Player } from 'shoukaku';
import type { Queue } from './Queue';
export declare class PlayerController {
    private readonly queue;
    private readonly player;
    constructor(queue: Queue, player: Player);
    private bindEvents;
    private handleStart;
    private handleEnd;
    private handleException;
    private handleStuck;
    private handleClosed;
    unbindEvents(): void;
}
