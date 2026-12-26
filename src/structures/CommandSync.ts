import { REST, Routes } from 'discord.js';
import type { Command } from './Command';
import { createLogger } from '../utils/logger';

const log = createLogger('CommandSync');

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

interface RemoteCommand {
  id: string;
  name: string;
  [key: string]: unknown;
}

/**
 * Normalizes a Discord application command JSON object so local builder output
 * and Discord REST GET output can be reliably compared without false diffs.
 */
export function normalizeCommandJson(raw: Record<string, unknown>): Record<string, unknown> {
  const cleanOptions = (opts: unknown): unknown[] => {
    if (!Array.isArray(opts)) return [];
    return opts.map((opt) => {
      const o = (opt ?? {}) as Record<string, unknown>;
      const normalized: Record<string, unknown> = {
        type: o.type,
        name: o.name,
        description: o.description ?? '',
      };

      if (o.required === true) normalized.required = true;
      if (o.autocomplete === true) normalized.autocomplete = true;
      if (typeof o.min_value === 'number') normalized.min_value = o.min_value;
      if (typeof o.max_value === 'number') normalized.max_value = o.max_value;
      if (typeof o.min_length === 'number') normalized.min_length = o.min_length;
      if (typeof o.max_length === 'number') normalized.max_length = o.max_length;
      if (Array.isArray(o.channel_types) && o.channel_types.length > 0) {
        normalized.channel_types = [...o.channel_types].sort();
      }
      if (Array.isArray(o.choices) && o.choices.length > 0) {
        normalized.choices = o.choices.map((c: any) => ({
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

  const result: Record<string, unknown> = {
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

export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableStringify(v)).join(',')}]`;
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * Computes a 3-way diff between local commands and currently registered Discord
 * commands: creates missing, patches changed, deletes removed, and skips unchanged.
 */
export async function syncApplicationCommands(
  commands: Command[],
  options: SyncOptions
): Promise<SyncReport> {
  const rest = new REST({ version: '10' }).setToken(options.token);
  const isGuild = Boolean(options.guildId);
  const scope: 'guild' | 'global' = isGuild ? 'guild' : 'global';
  const dryRun = Boolean(options.dryRun);

  const listRoute = isGuild
    ? Routes.applicationGuildCommands(options.clientId, options.guildId!)
    : Routes.applicationCommands(options.clientId);

  const itemRoute = (id: string) =>
    isGuild
      ? Routes.applicationGuildCommand(options.clientId, options.guildId!, id)
      : Routes.applicationCommand(options.clientId, id);

  log.info(
    `Fetching existing ${scope} commands${isGuild ? ` (${options.guildId})` : ''}...`
  );

  const remoteList = (await rest.get(listRoute)) as RemoteCommand[];
  const remoteByName = new Map<string, RemoteCommand>();
  for (const cmd of remoteList) {
    remoteByName.set(cmd.name, cmd);
  }

  const localNames = new Set<string>();
  const report: SyncReport = {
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
    const localJson = command.data.toJSON() as unknown as Record<string, unknown>;
    const name = String(localJson.name);
    localNames.add(name);

    const remote = remoteByName.get(name);
    if (!remote) {
      report.added.push(name);
      if (!dryRun) {
        await rest.post(listRoute, { body: localJson });
        log.info(`[+] Created /${name}`);
      } else {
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
    } else {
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
      } else {
        log.info(`[DRY RUN] Would delete /${remote.name} (id=${remote.id})`);
      }
    }
  }

  log.info(
    `Sync complete (${scope}${dryRun ? ', dry-run' : ''}): +${report.added.length} added, ~${report.updated.length} updated, -${report.removed.length} removed, =${report.unchanged.length} unchanged.`
  );

  return report;
}
