import { Message } from 'discord.js';

/**
 * Best-effort deletion of a transient bot message after a short delay.
 * Used to keep music channels tidy by removing "skipped", "added" and error
 * notices instead of letting them pile up.
 */
export function scheduleMessageCleanup(
  message: Message | null | undefined,
  delayMs = 15_000
): void {
  if (!message) return;

  const timer = setTimeout(() => {
    if (!message.deletable) return;
    void message.delete().catch(() => null);
  }, delayMs);

  // Do not keep the process alive just for a cleanup timer.
  if (typeof timer.unref === 'function') {
    timer.unref();
  }
}
