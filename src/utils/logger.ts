export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function resolveMinLevel(): LogLevel {
  const raw = (process.env.LOG_LEVEL ?? 'info').trim().toLowerCase();
  if (raw === 'debug' || raw === 'info' || raw === 'warn' || raw === 'error') {
    return raw;
  }
  return 'info';
}

const MIN_PRIORITY = LEVEL_PRIORITY[resolveMinLevel()];

function timestamp(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function shouldLog(level: LogLevel): boolean {
  return LEVEL_PRIORITY[level] >= MIN_PRIORITY;
}

function formatPrefix(level: LogLevel, scope: string): string {
  return `[${timestamp()}] [${level.toUpperCase()}] [${scope}]`;
}

export class Logger {
  constructor(private readonly scope: string) {}

  debug(message: string, ...meta: unknown[]): void {
    if (!shouldLog('debug')) return;
    console.debug(formatPrefix('debug', this.scope), message, ...meta);
  }

  info(message: string, ...meta: unknown[]): void {
    if (!shouldLog('info')) return;
    console.log(formatPrefix('info', this.scope), message, ...meta);
  }

  warn(message: string, ...meta: unknown[]): void {
    if (!shouldLog('warn')) return;
    console.warn(formatPrefix('warn', this.scope), message, ...meta);
  }

  error(message: string, ...meta: unknown[]): void {
    if (!shouldLog('error')) return;
    console.error(formatPrefix('error', this.scope), message, ...meta);
  }
}

export function createLogger(scope: string): Logger {
  return new Logger(scope);
}
