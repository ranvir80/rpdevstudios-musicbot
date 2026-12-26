"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.scheduleMessageCleanup = scheduleMessageCleanup;
/**
 * Best-effort deletion of a transient bot message after a short delay.
 * Used to keep music channels tidy by removing "skipped", "added" and error
 * notices instead of letting them pile up.
 */
function scheduleMessageCleanup(message, delayMs = 15_000) {
    if (!message)
        return;
    const timer = setTimeout(() => {
        if (!message.deletable)
            return;
        void message.delete().catch(() => null);
    }, delayMs);
    // Do not keep the process alive just for a cleanup timer.
    if (typeof timer.unref === 'function') {
        timer.unref();
    }
}
//# sourceMappingURL=cleanup.js.map