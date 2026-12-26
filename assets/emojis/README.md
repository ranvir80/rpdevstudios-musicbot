# Custom Discord Emojis (`assets/emojis/`)

These 24 aesthetic, transparent **128×128 PNG** icons are ready to upload directly to the **Discord Developer Portal → Your App → Emojis** (Application Emojis).

They include official-style platform logos (`youtube`, `spotify`, `soundcloud`) plus sleek minimalist playback and status icons inspired by Jockie Music.

## How to Upload & Enable

1. Open [Discord Developer Portal](https://discord.com/developers/applications) → select your bot → **Emojis** → **Add Emoji**.
2. Upload each `.png` file from this folder. **Keep the exact filename** (without `.png`) as the emoji name:
   - Platform icons: `youtube`, `spotify`, `soundcloud`, `music`
   - Playback icons: `play`, `pause`, `skip`, `previous`, `stop`, `shuffle`, `loop`, `loop_one`, `volume`, `queue`, `autoplay`, `search`
   - Status & nodes: `success`, `error`, `info`, `warning`, `loading`, `node_on`, `node_warn`, `node_off`
3. Copy `config/emojis.example.json` to `config/emojis.json`.
4. Paste each emoji's **numeric ID** (or full `<:name:ID>`) into `config/emojis.json`.
5. Restart the bot — all embeds automatically switch to your custom emojis (and fall back cleanly to minimal Unicode for any empty entry).
