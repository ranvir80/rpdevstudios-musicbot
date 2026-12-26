export type EmojiKey = 'youtube' | 'spotify' | 'soundcloud' | 'music' | 'play' | 'pause' | 'skip' | 'previous' | 'stop' | 'shuffle' | 'loop' | 'loop_one' | 'volume' | 'queue' | 'autoplay' | 'search' | 'success' | 'error' | 'info' | 'warning' | 'loading' | 'node_on' | 'node_warn' | 'node_off';
export declare function emoji(key: EmojiKey): string;
export declare function sourceEmoji(sourceOrUri?: string): string;
