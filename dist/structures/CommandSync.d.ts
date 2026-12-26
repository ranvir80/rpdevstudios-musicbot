import type { Command } from './Command';
export interface SyncReport {
    scope: 'guild' | 'global';
    guildId?: string;
    dryRun: boolean;
    added: string[];
    updated: string[];
    removed: string[];
    unchanged: string[];
}
export interface SyncOptions {
    token: string;
    clientId: string;
    guildId?: string;
    dryRun?: boolean;
}
/**
 * Normalizes a Discord application command JSON object so local builder output
 * and Discord REST GET output can be reliably compared without false diffs.
 */
export declare function normalizeCommandJson(raw: Record<string, unknown>): Record<string, unknown>;
export declare function stableStringify(value: unknown): string;
/**
 * Computes a 3-way diff between local commands and currently registered Discord
 * commands: creates missing, patches changed, deletes removed, and skips unchanged.
 */
export declare function syncApplicationCommands(commands: Command[], options: SyncOptions): Promise<SyncReport>;
