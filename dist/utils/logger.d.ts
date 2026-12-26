export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
export declare class Logger {
    private readonly scope;
    constructor(scope: string);
    debug(message: string, ...meta: unknown[]): void;
    info(message: string, ...meta: unknown[]): void;
    warn(message: string, ...meta: unknown[]): void;
    error(message: string, ...meta: unknown[]): void;
}
export declare function createLogger(scope: string): Logger;
