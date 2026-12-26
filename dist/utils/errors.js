"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toUserError = toUserError;
/**
 * Maps internal errors to clean, safe user-facing messages.
 */
function toUserError(error) {
    const raw = error instanceof Error ? error.message : String(error ?? '');
    if (/no audio node|audio node|lavalink node|no available lavalink nodes|node is not connected/i.test(raw)) {
        return raw;
    }
    if (/ip discovery|udp traffic/i.test(raw)) {
        return 'Voice connection timed out (UDP traffic blocked on the audio host).';
    }
    if (/missing permissions|missing access|forbidden|cannot connect|not connected to voice/i.test(raw)) {
        return "I don't have permission to join or speak in that voice channel.";
    }
    if (/unauthorized|invalid token|401/i.test(raw)) {
        return 'Audio server authentication failed. Check your node password.';
    }
    if (/failed to resolve|no results|load failed|no matches/i.test(raw)) {
        return 'Could not load that track. Try another link or search term.';
    }
    return 'Something went wrong while processing that request.';
}
//# sourceMappingURL=errors.js.map