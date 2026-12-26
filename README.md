# MusicBot (Discord.js v14 • Lavalink v4 • Multi-Node)

> Built by **[Ranvir](https://ranvirpardeshi.vercel.app)** (`ranvirpardeshi.vercel.app`)

A fast, clean, minimal **Jockie Music–style** Discord music bot powered by **TypeScript**, **discord.js v14**, **Shoukaku v4**, **`spotify-url-info`**, and **`youtube-dl-exec`** — with **zero button clutter**, custom Discord emojis, parallel multi-node Lavalink failover, and universal YouTube AutoMix autoplay.

---

## Prerequisites

- **Node.js** v18+ (v20+ recommended)
- **Lavalink v4** — either 1–5+ external nodes or a self-hosted `Lavalink.jar` (Java 17+) using the included `application.yml`
- **Optional:** `yt-dlp` binary for the `youtube-dl-exec` fallback resolver

---

## How It Works

```text
/play <query> [engine]
   │
   ├─► 1. Spotify URL?     ──► Direct Lavalink (LavaSrc/native, prefers nodes that return playable tracks)
   │                           └─► Fallback: spotify-url-info metadata ──► match on Lavalink (ytm/yt/sc)
   ├─► 2. Normal / URL     ──► LavalinkResolver (ytmsearch → ytsearch → scsearch)
   │                           └─► LavalinkManager races all healthy nodes in parallel (Promise.any)
   │                               and tracks latency + CPU + dropped frames via nodeResolver
   └─► 3. Fallback         ──► youtube-dl-exec (yt-dlp) metadata / stream extraction (+ optional cookies.txt)
```

### Core Systems
- **Multi-Lavalink Pool (`src/client/LavalinkManager.ts` & `src/config/nodes.ts`)**
  - Supports **1–20 nodes** via `config/lavalink.nodes.json`, `LAVALINK_NODES_JSON`, or numbered env vars (`LAVALINK_NODE_1_HOST`, `LAVALINK_NODE_2_HOST`, …).
  - **Parallel resolve racing (`Promise.any`)**: queries all connected nodes simultaneously and returns the first winner immediately (~200–500ms instead of waiting on timeouts).
  - **Real-time audio health scoring (`scoreNode` + `nodeResolver`)**: picks nodes by Lavalink penalty, CPU load, dropped/deficit frames, and measured response latency.
  - **Fast failover & backoff supervisor**: drops dead nodes after 2 quick retries, promotes the healthiest node immediately, and reconnects offline nodes with exponential backoff (`15s → 30s → 60s → 120s`).
- **Universal Autoplay Engine (`src/engines/AutoplayEngine.ts`)**
  - Works for **YouTube, Spotify, SoundCloud, HTTP, and direct queries**.
  - Finds a YouTube video ID (matching non-YT tracks onto YouTube first), pulls YouTube AutoMix (`RD{id}`), filters out repeats (last 50 IDs), live streams, `<30s` clips, `>12m` loops, and duplicate versions, and caches the remaining batch per guild for instant next tracks.
- **Race-Free Queue & Stuck-Track Watchdog (`src/structures/Queue.ts` & `QueueManager.ts`)**
  - Per-guild `pendingCreates` lock prevents duplicate voice joins from simultaneous `/play` calls.
  - Serialized Now Playing updates (deletes old message in parallel with sending new one).
  - Watchdog advances tracks automatically if a public Lavalink node freezes near the end or mid-track without firing `end`.
- **Smart Incremental Slash Command Sync (`src/structures/CommandSync.ts`)**
  - Normalizes local vs remote Discord command JSON and runs a 3-way diff: **POST** only added, **PATCH** only modified (keeps command IDs), **DELETE** only removed, **skip** unchanged.
- **Minimal UI & Custom Emojis (`src/utils/embed.ts` & `src/utils/emojis.ts`)**
  - Clean dark embeds with zero action-row buttons.
  - Uses your uploaded custom emojis from `config/emojis.json` with clean Unicode fallbacks.

---

## Discord Bot Setup

1. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications) and add a **Bot**.
2. **Gateway Intents:** No privileged intents required — the bot only uses `Guilds` and `GuildVoiceStates`.
3. **Copy** your **Bot Token** (`DISCORD_TOKEN`) and **Application/Client ID** (`CLIENT_ID`).
4. **Invite the bot** using your Client ID with scopes `bot` + `applications.commands`:
   - Minimal music permissions (`279209929728`):
     `https://discord.com/oauth2/authorize?client_id=YOUR_CLIENT_ID&permissions=279209929728&scope=bot%20applications.commands`
   - With optional Administrator checkbox (`279209929736`):
     `https://discord.com/oauth2/authorize?client_id=YOUR_CLIENT_ID&permissions=279209929736&scope=bot%20applications.commands`

---

## Quick Start

```bash
# 1. Install dependencies
npm install
# If GitHub rate-limits youtube-dl-exec's postinstall, use:
# npm install --ignore-scripts

# 2. Configure environment
cp .env.example .env
# Fill in DISCORD_TOKEN, CLIENT_ID, and your Lavalink node(s)

# 3. Preview & sync slash commands (only updates what changed)
npm run sync-commands:dry
npm run sync-commands

# 4. Build & start
npm run build
npm start
```

Development mode: `npm run dev`

---

## Multi-Lavalink Node Setup

The bot loads nodes in priority order:

1. **JSON file (recommended):** Copy `config/lavalink.nodes.example.json` → `config/lavalink.nodes.json` (or set `LAVALINK_NODES_FILE`).
2. **JSON env var:** Set `LAVALINK_NODES_JSON` to a JSON array of node objects.
3. **Numbered env vars (1–20 nodes):**
   ```env
   LAVALINK_NODE_1_NAME=Node-1-Main
   LAVALINK_NODE_1_HOST=lava1.example.com
   LAVALINK_NODE_1_PORT=443
   LAVALINK_NODE_1_PASSWORD=your_password
   LAVALINK_NODE_1_SECURE=true
   ```
4. **Legacy single-node env vars:** `LAVALINK_HOST`, `LAVALINK_PORT`, `LAVALINK_PASSWORD`, `LAVALINK_SECURE`, `LAVALINK_NAME`.

### Self-Hosting Lavalink v4
Place `Lavalink.jar` alongside the included `application.yml` and run `java -jar Lavalink.jar`. Change the default password (`youshallnotpass`) in both `application.yml` and your bot config.

---

## Environment Variables Reference

| Variable | Default | Description |
|---|---|---|
| `DISCORD_TOKEN` | *(required)* | Discord bot token |
| `CLIENT_ID` | *(required)* | Discord application client ID |
| `GUILD_ID` | *(empty)* | Optional guild ID for instant guild-scoped command sync (empty = global) |
| `OWNER_IDS` | *(empty)* | Comma-separated Discord user IDs allowed to run `/sync` |
| `DEFAULT_VOLUME` | `100` | Initial player volume (`1`–`100`) |
| `DEFAULT_SEARCH_ENGINE` | `ytmsearch` | Primary engine: `ytmsearch`, `ytsearch`, `scsearch`, or `spsearch` |
| `FALLBACK_SEARCH_ENGINES` | `ytmsearch,ytsearch,scsearch` | Comma-separated engine fallback chain |
| `ENABLE_YTDLP_FALLBACK` | `true` | Enable/disable `youtube-dl-exec` fallback |
| `YTDLP_COOKIES_PATH` | *(auto: `config/cookies.txt`)* | Optional Netscape cookies file for `yt-dlp` |
| `INACTIVITY_TIMEOUT_SECONDS` | `60` | Leave voice after idle for N seconds (`5`–`3600`) |
| `EMPTY_CHANNEL_TIMEOUT_SECONDS` | `60` | Leave voice when no humans remain for N seconds (`5`–`3600`) |
| `MAX_QUEUE_SIZE` | `500` | Maximum queued tracks per guild (`10`–`5000`) |
| `MAX_PLAYLIST_TRACKS` | `200` | Maximum tracks loaded per playlist (`1`–`1000`) |
| `EPHEMERAL_REPLIES` | `false` | `false` = visible Jockie-style replies; `true` = ephemeral only |
| `AUTO_SYNC_COMMANDS` | `false` | Run smart diff-based slash command sync automatically on startup |
| `EMOJIS_FILE` | *(auto: `config/emojis.json`)* | Optional path to custom emoji ID JSON file |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, or `error` |
| `LAVALINK_DEBUG` | `false` | Print raw Shoukaku node debug logs |

---

## Custom Emojis Setup

1. Open [Discord Developer Portal](https://discord.com/developers/applications) → your bot → **Emojis** → **Add Emoji**.
2. Upload all 24 PNG icons from `assets/emojis/` keeping the exact filename (without `.png`) as the emoji name (`youtube`, `spotify`, `soundcloud`, `play`, `pause`, `skip`, `stop`, `shuffle`, `loop`, `loop_one`, `volume`, `queue`, `autoplay`, etc.).
3. Copy `config/emojis.example.json` to `config/emojis.json` and paste each emoji's numeric ID (or full `<:name:ID>`).
4. Restart the bot — embeds automatically use your custom emojis (and fall back cleanly to Unicode for any empty entry).

See [assets/emojis/README.md](assets/emojis/README.md) for the full icon list.

---

## Slash Commands (20)

| Group | Commands |
|---|---|
| **Playback** | `/play <query> [engine]`, `/pause`, `/resume`, `/skip`, `/skipto <pos>`, `/previous`, `/seek <time>`, `/stop`, `/leave` |
| **Queue & Modes** | `/queue [page]`, `/nowplaying`, `/shuffle`, `/loop <off\|track\|queue>`, `/autoplay [on\|off]`, `/remove <pos>`, `/clear`, `/volume <1-100>` |
| **System** | `/node`, `/sync [dry_run]`, `/help` |

### Syncing Commands
- Preview changes without touching Discord: `npm run sync-commands:dry`
- Apply only added / changed / deleted commands: `npm run sync-commands`
- Sync from inside Discord (owner/admin): `/sync [dry_run]`

---

## Hosting & Deployment Notes

- Always include `dist/` and `config/emojis.json` when uploading prebuilt archives — exclude `node_modules/` and `.env` (set secrets in your host panel's Environment Variables).
- If your host builds from `src/`, set the build command to `npm run build` and start command to `npm start`.
- **On hosts that block postinstall scripts** (e.g. `npm warn allow-scripts: youtube-dl-exec`), the bot runs normally without `yt-dlp`. Run `npm approve-scripts youtube-dl-exec` (or install `yt-dlp` globally) only if you need the fallback binary.

---

## Project Structure

```text
musicbot/
├── assets/emojis/                  # 24 transparent 128×128 PNG icons + upload guide
├── config/
│   ├── emojis.json                 # Active custom Discord emoji IDs
│   ├── emojis.example.json         # Template
│   └── lavalink.nodes.example.json # Multi-node JSON template
├── src/
│   ├── index.ts                    # Entry point & graceful shutdown
│   ├── deploy.ts                   # CLI for smart incremental slash command sync
│   ├── client/                     # MusicClient & multi-node LavalinkManager
│   ├── config/                     # Env loader, validation & multi-node parser
│   ├── engines/                    # TrackResolver, Lavalink, Spotify, yt-dlp, AutoplayEngine
│   ├── events/                     # Ready, InteractionCreate, VoiceStateUpdate, Error
│   ├── structures/                 # Command, CommandHandler, CommandSync, Queue, QueueManager, PlayerController
│   ├── commands/                   # 20 clean slash commands
│   ├── types/                      # Shared interfaces & source detection
│   └── utils/                      # Embeds, emojis, formatters, logger, errors, cleanup
├── application.yml                 # Self-hosted Lavalink v4 config (with YouTube plugin & OAuth)
├── .env.example                    # Clean environment variable template (no secrets)
├── .gitignore
├── package.json
└── tsconfig.json
```

---

## Tips & Troubleshooting

- **`/node`**: Shows live state, active node (`★`), players, CPU, RAM, measured ping (`ms`), uptime, and whether `yt-dlp` fallback is `ready`, `ready (cookies)`, or `unavailable`.
- **Avoid rate-limiting your bot host IP**: Set `ENABLE_YTDLP_FALLBACK=false` so 100% of YouTube requests go through your Lavalink nodes.
- **Optional `yt-dlp` cookies support**:
  1. Export a Netscape-format `cookies.txt` from a **secondary/throwaway** Google account (never your main account).
  2. Save it as `config/cookies.txt` (auto-detected) or set `YTDLP_COOKIES_PATH=/path/to/cookies.txt` in `.env`.
  3. Empty/missing/unreadable files are safely ignored, malformed/expired cookie errors automatically retry once without cookies, and `config/cookies.txt` / `*.cookies.txt` are git-ignored.
  - *Note:* `yt-dlp` handles track/metadata fallback only — streaming audio to Discord voice still requires at least 1 connected Lavalink node.
- **Self-hosted Lavalink YouTube login**: Enable `plugins.youtube.oauth.enabled: true` in `application.yml` and sign in with a secondary Google account via the device code printed on startup.
- **Keep secrets safe**: `.gitignore` excludes `.env`, `config/lavalink.nodes.json`, `config/cookies.txt`, `node_modules/`, `dist/`, logs, and zip archives.

---

## Contributing

Contributions are open and welcome! Feel free to open an issue for bugs or feature ideas, or fork the repo and submit a pull request (`npx tsc --noEmit && npm run build` before opening a PR).

---

## Author

Built with care by **Ranvir** — [ranvirpardeshi.vercel.app](https://ranvirpardeshi.vercel.app)
