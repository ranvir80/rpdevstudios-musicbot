"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupErrorHandling = setupErrorHandling;
const logger_1 = require("../utils/logger");
const log = (0, logger_1.createLogger)('Error');
function setupErrorHandling(client) {
    client.on('error', (error) => {
        log.error('Discord client error:', error);
    });
    client.on('warn', (warning) => {
        log.warn('Discord client warning:', warning);
    });
    process.on('unhandledRejection', (reason) => {
        log.error('Unhandled Rejection:', reason);
    });
    process.on('uncaughtException', (error) => {
        log.error('Uncaught Exception:', error);
    });
}
//# sourceMappingURL=error.js.map