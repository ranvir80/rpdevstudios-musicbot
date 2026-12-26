import { Message } from 'discord.js';
/**
 * Best-effort deletion of a transient bot message after a short delay.
 * Used to keep music channels tidy by removing "skipped", "added" and error
 * notices instead of letting them pile up.
 */
export declare function scheduleMessageCleanup(message: Message | null | undefined, delayMs?: number): void;
