/**
 * Formats milliseconds into human-readable duration (MM:SS or HH:MM:SS).
 */
export declare function formatDuration(ms: number): string;
/**
 * Formats milliseconds into compact uptime string (e.g. "2d 4h 12m").
 */
export declare function formatUptime(ms: number): string;
/**
 * Parses a time string (`1:30`, `1:02:15`, `90`, `90s`, `2m30s`) into milliseconds.
 * Returns null if the input is invalid.
 */
export declare function parseTimeToMs(input: string): number | null;
/**
 * Truncates text with an ellipsis if it exceeds maxLength.
 */
export declare function truncate(text: string, maxLength?: number): string;
/**
 * Escapes Discord markdown control characters so track titles/authors cannot
 * break embed formatting.
 */
export declare function escapeMarkdown(text: string): string;
