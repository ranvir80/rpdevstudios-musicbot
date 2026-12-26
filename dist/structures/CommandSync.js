"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeCommandJson = normalizeCommandJson;
exports.stableStringify = stableStringify;
exports.syncApplicationCommands = syncApplicationCommands;
const discord_js_1 = require("discord.js");
const logger_1 = require("../utils/logger");
const log = (0, logger_1.createLogger)('CommandSync');
/**
 * Normalizes a Discord application command JSON object so local builder output
 * and Discord REST GET output can be reliably compared without false diffs.
 */
function normalizeCommandJson(raw) {
    const cleanOptions = (opts) => {
        if (!Array.isArray(opts))
            return [];
        return opts.map((opt) => {
            const o = (opt ?? {});
            const normalized = {
                type: o.type,
                name: o.name,
                description: o.description ?? '',
            };
            if (o.required === true)
                normalized.required = true;
            if (o.autocomplete === true)
                normalized.autocomplete = true;
            if (typeof o.min_value === 'number')
                normalized.min_value = o.min_value;
            if (typeof o.max_value === 'number')
                normalized.max_value = o.max_value;
            if (typeof o.min_length === 'number')
                normalized.min_length = o.min_length;
            if (typeof o.max_length === 'number')
                normalized.max_length = o.max_length;
            if (Array.isArray(o.channel_types) && o.channel_types.length > 0) {
                normalized.channel_types = [...o.channel_types].sort();
            }
            if (Array.isArray(o.choices) && o.choices.length > 0) {
                normalized.choices = o.choices.map((c) => ({
                    name: c.name,
                    value: c.value,
                }));
            }
            if (Array.isArray(o.options) && o.options.length > 0) {
                normalized.options = cleanOptions(o.options);
            }
            return normalized;
        });
    };
    const result = {
        type: raw.type ?? 1, // CHAT_INPUT
        name: raw.name,
        description: raw.description ?? '',
        options: cleanOptions(raw.options),
    };
    if (raw.default_member_permissions != null) {
        result.default_member_permissions = String(raw.default_member_permissions);
    }
    if (raw.nsfw === true) {
        result.nsfw = true;
    }
    if (raw.dm_permission === false) {
        result.dm_permission = false;
    }
    return result;
}
function stableStringify(value) {
    if (Array.isArray(value)) {
        return `[${value.map((v) => stableStringify(v)).join(',')}]`;
    }
    if (value && typeof value === 'object') {
        const obj = value;
        const keys = Object.keys(obj).sort();
        return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
    }
    return JSON.stringify(value);
}
/**
 * Computes a 3-way diff between local commands and currently registered Discord
 * commands: creates missing, patches changed, deletes removed, and skips unchanged.
 */
async function syncApplicationCommands(commands, options) {
    const rest = new discord_js_1.REST({ version: '10' }).setToken(options.token);
    const isGuild = Boolean(options.guildId);
    const scope = isGuild ? 'guild' : 'global';
    const dryRun = Boolean(options.dryRun);
    const listRoute = isGuild
        ? discord_js_1.Routes.applicationGuildCommands(options.clientId, options.guildId)
        : discord_js_1.Routes.applicationCommands(options.clientId);
    const itemRoute = (id) => isGuild
        ? discord_js_1.Routes.applicationGuildCommand(options.clientId, options.guildId, id)
        : discord_js_1.Routes.applicationCommand(options.clientId, id);
    log.info(`Fetching existing ${scope} commands${isGuild ? ` (${options.guildId})` : ''}...`);
    const remoteList = (await rest.get(listRoute));
    const remoteByName = new Map();
    for (const cmd of remoteList) {
        remoteByName.set(cmd.name, cmd);
    }
    const localNames = new Set();
    const report = {
        scope,
        guildId: options.guildId,
        dryRun,
        added: [],
        updated: [],
        removed: [],
        unchanged: [],
    };
    // 1. Check additions & updates
    for (const command of commands) {
        const localJson = command.data.toJSON();
        const name = String(localJson.name);
        localNames.add(name);
        const remote = remoteByName.get(name);
        if (!remote) {
            report.added.push(name);
            if (!dryRun) {
                await rest.post(listRoute, { body: localJson });
                log.info(`[+] Created /${name}`);
            }
            else {
                log.info(`[DRY RUN] Would create /${name}`);
            }
            continue;
        }
        const localSig = stableStringify(normalizeCommandJson(localJson));
        const remoteSig = stableStringify(normalizeCommandJson(remote));
        if (localSig === remoteSig) {
            report.unchanged.push(name);
            continue;
        }
        report.updated.push(name);
        if (!dryRun) {
            await rest.patch(itemRoute(remote.id), { body: localJson });
            log.info(`[~] Updated /${name} (id=${remote.id})`);
        }
        else {
            log.info(`[DRY RUN] Would update /${name} (id=${remote.id})`);
        }
    }
    // 2. Delete obsolete commands that no longer exist locally
    for (const remote of remoteList) {
        if (!localNames.has(remote.name)) {
            report.removed.push(remote.name);
            if (!dryRun) {
                await rest.delete(itemRoute(remote.id));
                log.info(`[-] Deleted /${remote.name} (id=${remote.id})`);
            }
            else {
                log.info(`[DRY RUN] Would delete /${remote.name} (id=${remote.id})`);
            }
        }
    }
    log.info(`Sync complete (${scope}${dryRun ? ', dry-run' : ''}): +${report.added.length} added, ~${report.updated.length} updated, -${report.removed.length} removed, =${report.unchanged.length} unchanged.`);
    return report;
}
//# sourceMappingURL=CommandSync.js.map