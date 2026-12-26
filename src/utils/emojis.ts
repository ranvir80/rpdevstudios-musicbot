import fs from 'fs';
import path from 'path';

export type EmojiKey =
  | 'youtube'
  | 'spotify'
  | 'soundcloud'
  | 'music'
  | 'play'
  | 'pause'
  | 'skip'
  | 'previous'
  | 'stop'
  | 'shuffle'
  | 'loop'
  | 'loop_one'
  | 'volume'
  | 'queue'
  | 'autoplay'
  | 'search'
  | 'success'
  | 'error'
  | 'info'
  | 'warning'
  | 'loading'
  | 'node_on'
  | 'node_warn'
  | 'node_off';

/**
 * Clean minimal Unicode fallbacks used until you upload the PNG icons from
 * `assets/emojis/` to the Discord Developer Portal and put their IDs into
 * `config/emojis.json`.
 */
const FALLBACK_EMOJIS: Record<EmojiKey, string> = {
  youtube: '▶',
  spotify: '●',
  soundcloud: '☁',
  music: '♪',
  play: '▶',
  pause: '⏸',
  skip: '⏭',
  previous: '⏮',
  stop: '⏹',
  shuffle: '⇄',
  loop: '↻',
  loop_one: '↺',
  volume: '♪',
  queue: '≡',
  autoplay: '✦',
  search: '⌕',
  success: '✓',
  error: '✕',
  info: 'ℹ',
  warning: '!',
  loading: '…',
  node_on: '🟢',
  node_warn: '🟡',
  node_off: '🔴',
};

type EmojiOverrideMap = Partial<Record<EmojiKey, string>>;

function loadEmojiOverrides(): EmojiOverrideMap {
  const candidates = [
    process.env.EMOJIS_FILE?.trim(),
    path.resolve(process.cwd(), 'config', 'emojis.json'),
  ].filter(Boolean) as string[];

  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, unknown>;
      const result: EmojiOverrideMap = {};
      for (const key of Object.keys(FALLBACK_EMOJIS) as EmojiKey[]) {
        const raw = parsed[key];
        if (typeof raw === 'string' && raw.trim().length > 0) {
          const val = raw.trim();
          // Allow either a full Discord emoji string (`<:name:123>`) or just the numeric ID.
          result[key] = /^\d{15,22}$/.test(val) ? `<:${key}:${val}>` : val;
        }
      }
      return result;
    } catch {
      // Ignore malformed file and fall back cleanly.
    }
  }

  return {};
}

const CUSTOM_EMOJIS: EmojiOverrideMap = loadEmojiOverrides();

export function emoji(key: EmojiKey): string {
  return CUSTOM_EMOJIS[key] ?? FALLBACK_EMOJIS[key];
}

export function sourceEmoji(sourceOrUri?: string): string {
  const s = (sourceOrUri ?? '').toLowerCase();
  if (s.includes('spotify')) return emoji('spotify');
  if (s.includes('soundcloud') || s.includes('snd.sc')) return emoji('soundcloud');
  if (s.includes('youtube') || s.includes('youtu.be') || s.includes('ytmusic')) {
    return emoji('youtube');
  }
  return emoji('music');
}
