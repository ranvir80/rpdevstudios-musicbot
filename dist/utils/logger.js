"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Logger = void 0;
exports.createLogger = createLogger;
const LEVEL_PRIORITY = {
    debug: 10,
    info: 20,
    warn: 30,
    error: 40,
};
function resolveMinLevel() {
    const raw = (process.env.LOG_LEVEL ?? 'info').trim().toLowerCase();
    if (raw === 'debug' || raw === 'info' || raw === 'warn' || raw === 'error') {
        return raw;
    }
    return 'info';
}
const MIN_PRIORITY = LEVEL_PRIORITY[resolveMinLevel()];
function timestamp() {
    return new Date().toISOString().replace('T', ' ').slice(0, 19);
}
function shouldLog(level) {
    return LEVEL_PRIORITY[level] >= MIN_PRIORITY;
}
function formatPrefix(level, scope) {
    return `[${timestamp()}] [${level.toUpperCase()}] [${scope}]`;
}
class Logger {
    scope;
    constructor(scope) {
        this.scope = scope;
    }
    debug(message, ...meta) {
        if (!shouldLog('debug'))
            return;
        console.debug(formatPrefix('debug', this.scope), message, ...meta);
    }
    info(message, ...meta) {
        if (!shouldLog('info'))
            return;
        console.log(formatPrefix('info', this.scope), message, ...meta);
    }
    warn(message, ...meta) {
        if (!shouldLog('warn'))
            return;
        console.warn(formatPrefix('warn', this.scope), message, ...meta);
    }
    error(message, ...meta) {
        if (!shouldLog('error'))
            return;
        console.error(formatPrefix('error', this.scope), message, ...meta);
    }
}
exports.Logger = Logger;
function createLogger(scope) {
    return new Logger(scope);
}
//# sourceMappingURL=logger.js.map