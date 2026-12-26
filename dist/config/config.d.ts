import { BotConfig } from '../types';
export declare const config: BotConfig;
/**
 * Validates required configuration values before starting the client or syncing commands.
 */
export declare function validateConfig(cfg?: BotConfig): void;
