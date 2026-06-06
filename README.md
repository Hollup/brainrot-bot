# brainrot-bot

A Twitter/X bot that turns X Articles into short-form brainrot videos — automatically.

Tag `@slopmaxxx` on any tweet that links to an X Article and the bot replies with a vertical video: punchy AI-narrated script, word-level karaoke captions, background gameplay, lo-fi music.

---

## How it works

```
mention received
      │
      ▼
GET /2/tweets/:id          ← X API v2, tweet.fields=article
tweet.article.plain_text   ← full article body, no scraping needed
      │
      ▼
sanitize + truncate        ← strip URLs / mentions / control chars
      │
      ▼
GPT-4o-mini                ← article → brainrot script (≤150 words)
      │
      ▼
OpenAI TTS (tts-1-hd)     ← script → MP3 voice (echo, 1.2×)
      │
      ▼
Whisper (whisper-1)        ← MP3 → per-word timestamps
      │
      ▼
ASS subtitle builder       ← karaoke \kf tags, 3-word lines, yellow highlight
      │
      ▼
FFmpeg compose             ← background clip + voice + music + subtitles → MP4
      │
      ▼
X Media Upload + reply     ← @user here's your brainrot 🧠
```

---

## Tech stack

| Layer | Tool |
|---|---|
| Bot loop | `twitter-api-v2`, polling every 2 min |
| Script | OpenAI `gpt-4o-mini` |
| Voice | OpenAI TTS `tts-1-hd` |
| Captions | OpenAI `whisper-1` (word-level timestamps) → ASS |
| Video | FFmpeg — scale/crop/subtitle filter, libx264 |
| State | SQLite via `better-sqlite3` |
| Deploy | Docker → Railway |

---

## Features

- **X Article extraction** — reads `tweet.article.plain_text` directly from the v2 API, no browser scraping
- **Prompt-injection defence** — article body is wrapped in `<article>` tags; system prompt marks it untrusted
- **Word-level karaoke** — Whisper timestamps drive ASS `\kf` tags so each word highlights exactly as it's spoken
- **Deduplication** — SQLite tracks processed mentions and parent tweet IDs; same article tagged twice gets a link to the original reply, not a second render
- **Daily cap** — configurable render limit with rotating reply variants (X blocks duplicate reply text)
- **Dry-run mode** — renders video locally, skips upload and reply

---

## Setup

### 1. Clone and install

```bash
git clone https://github.com/Hollup/brainrot-bot
cd brainrot-bot
npm install
```

### 2. Add assets

The bot needs a background video clip and (optionally) music:

```
assets/
  your-background.mp4   # any vertical 9:16 clip, will be looped and cropped
  music/
    track.mp3           # optional — mixed at low volume under the voice
```

### 3. Configure

```bash
cp .env.example .env
# fill in OPENAI_API_KEY, X API keys, BOT_USER_ID, BOT_USERNAME
```

### 4. Run

```bash
# One-off render test (reads src/test-script.txt)
npm test

# Full bot
npx ts-node src/index.ts

# Or via Docker
docker build -t brainrot-bot .
docker run --env-file .env brainrot-bot
```

---

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `OPENAI_API_KEY` | yes | Used for GPT-4o-mini, TTS, and Whisper |
| `X_API_KEY` / `X_API_SECRET` | yes | OAuth 1.0a for posting tweets |
| `X_API_ACCESS_TOKEN` / `X_API_ACCESS_SECRET` | yes | Bot account OAuth tokens |
| `X_API_BEARER_TOKEN` | yes | Bearer token for v2 read endpoints |
| `BOT_USER_ID` | yes | Numeric ID of the bot account |
| `BOT_USERNAME` | yes | Handle without `@` (used in dedup reply links) |
| `DAILY_CAP` | no | Max renders per day. `0` = unlimited |
| `BOT_ENABLED` | no | Set `false` to pause polling without redeploy |
| `POLL_INTERVAL_SECONDS` | no | Mention polling interval (default: `120`) |
| `DRY_RUN` | no | Render video but skip upload and reply |

---

## Project structure

```
src/
├── index.ts        # Entry point — polling loop + graceful shutdown
├── bot.ts          # Mention processing, reply logic, dedup
├── scraper.ts      # X Article extraction from v2 API
├── scriptgen.ts    # GPT-4o-mini: article → brainrot script
├── tts.ts          # OpenAI TTS: script → MP3
├── captions.ts     # Whisper timestamps → ASS karaoke subtitles
├── composer.ts     # FFmpeg: background + voice + music + subs → MP4
├── renderer.ts     # Pipeline: TTS → captions → compose
├── db.ts           # SQLite: mentions, parent dedup, daily counts
└── video-config.ts # Caption style, output size, TTS voice/speed
```

---

## Deployment (Railway)

The included `Dockerfile` installs ffmpeg and Microsoft core fonts (Impact for captions). Push to GitHub, connect the repo in Railway, set env vars, deploy.

The `Procfile` is also included for non-Docker Railway deployments:

```
web: node dist/index.js
```

---

## License

MIT
