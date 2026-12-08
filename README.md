# Xtra

A local-first personal content recommender you own. Ingest articles, blog posts, YouTube videos, and social feeds — learn your taste from your own feedback, and rank it all with code you control. No accounts, no cloud, no platform algorithm.

One SQLite file = your whole taste graph.

## Features

- **Multi-source ingestion** — RSS/Atom, Hacker News, arXiv, YouTube, Markdown-index blogs
- **Local embeddings** — `all-MiniLM-L6-v2` (384-dim) via `@huggingface/transformers`, no API keys
- **Feedback-driven ranking** — time-decayed taste profile, cosine similarity, source affinity, freshness decay, MMR diversity + exploration slots
- **Interactive web UI** — like/save/dislike, seen + dwell tracking, load-more feed, "why am I seeing this?" explanations
- **Library** — saved items and recently-opened history, excluding seen items from the feed
- **Curated feed catalog** — 40+ verified feeds across engineering, AI, design, music, and social
- **Daily digest** — open a ranked HTML summary from the UI or with `pnpm digest`
- **Single-file database** — `data/xtra.sqlite`, trivially backed up and inspectable
- **Mobile app (scaffold)** — Expo SDK 58 client that connects to your local engine over Wi-Fi

## Stack

| Layer      | Tech                                     |
| ---------- | ---------------------------------------- |
| Monorepo   | pnpm workspaces                          |
| Database   | SQLite + Drizzle ORM                     |
| Ingestion  | rss-parser, Readability.js, linkedom     |
| Embeddings | `@huggingface/transformers` (local ONNX) |
| API        | Hono (Node)                              |
| UI         | Vite + React                             |
| Mobile     | Expo SDK 58 + React Native + Expo Router |
| Contracts  | Shared TypeScript types + API client     |

## Quick Start

```bash
pnpm install
pnpm ingest           # fetch all active sources (creates data/xtra.sqlite on first run)
pnpm embed            # embed new items (downloads the model on first run)
pnpm dev              # API on http://localhost:3001, web UI on http://localhost:5173
```

To run a single production-style server that serves both the API and the built UI:

```bash
pnpm build
pnpm --filter @xtra/server start   # http://localhost:3001
```

For the mobile app, expose the server on your LAN and pair a device:

```bash
pnpm api:token                 # generate data/api-token (once)
HOST=0.0.0.0 pnpm dev:server   # listen on the LAN
pnpm pair                      # print a QR code with URL + token
pnpm dev:mobile                # start Expo; scan the QR in the app
```

## Commands

| Command            | Description                                                         |
| ------------------ | ------------------------------------------------------------------- |
| `pnpm dev`         | Start Hono API (port 3001) + Vite web (port 5173)                   |
| `pnpm build`       | Type-check and build all packages                                   |
| `pnpm typecheck`   | Type-check without emitting                                         |
| `pnpm test`        | Run contracts, mobile, core, and server tests                       |
| `pnpm dev:mobile`  | Start the Expo dev server                                           |
| `pnpm mobile:build:android` | EAS preview APK build                                      |
| `pnpm mobile:build:ios`     | EAS production iOS build                                   |
| `pnpm api:token`   | Generate a LAN pairing token in `data/api-token`                    |
| `pnpm pair`        | Print a pairing QR (server URL + token)                             |
| `pnpm check`       | Lint + format check (Biome)                                         |
| `pnpm format`      | Auto-format the codebase                                            |
| `pnpm ingest`      | Fetch feeds (supports `-- --no-extract` to skip content extraction) |
| `pnpm embed`       | Generate embeddings for unembedded items                            |
| `pnpm rank`        | Print ranked feed to stdout                                         |
| `pnpm digest`      | Generate `data/digest-YYYY-MM-DD.html`                              |
| `pnpm db:init`     | Apply pending migrations (also runs automatically on startup)       |
| `pnpm db:generate` | Generate a migration after editing the Drizzle schema               |

## Project Structure

```
xtra/
├── packages/core/        # db schema, ingestion, embeddings, ranking, digest
│   ├── drizzle/          # SQL migrations (applied on startup)
│   └── src/
│       ├── db/           # Drizzle schema, connection, migration bootstrap
│       ├── ingest/       # feed, hackernews, youtube, markdown-index, extract
│       ├── embed/        # local MiniLM embedding pipeline
│       ├── rank/         # cosine + freshness + MMR + exploration
│       ├── profile/      # weighted event accumulation
│       ├── digest/       # daily HTML digest
│       └── sources/      # source CRUD + catalog + validation
├── packages/contracts/   # shared API types + fetch client (web + mobile)
├── apps/server/          # Hono API server (+ auth, LAN pairing)
├── apps/web/             # Vite + React UI
├── apps/mobile/          # Expo SDK 58 + Expo Router client
└── config/
    ├── sources.json      # seed sources (config is seed, DB is truth)
    └── feed-catalog.json # curated ~40 verified feeds by category
```

## API Endpoints

| Method   | Path                                     | Description                                                       |
| -------- | ---------------------------------------- | ----------------------------------------------------------------- |
| `GET`    | `/api/health`                            | Liveness + whether auth is required (unauthenticated)             |
| `GET`    | `/api/feed?limit=&exclude=&includeSeen=` | Ranked items for current profile (seen items excluded by default) |
| `GET`    | `/api/items/:id`                         | Item detail                                                       |
| `GET`    | `/api/items/:id/explain`                 | "Why am I seeing this?" explanation                               |
| `POST`   | `/api/events`                            | Record feedback (like/dislike/save/open/seen/dwell/read)          |
| `GET`    | `/api/saved`                             | Saved items, most recently saved first                            |
| `GET`    | `/api/history`                           | Recently opened items                                             |
| `GET`    | `/api/digest`                            | Ranked HTML digest                                                |
| `GET`    | `/api/profile`                           | Current taste vector (debug)                                      |
| `POST`   | `/api/fetch`                             | Run ingestion for all active sources                              |
| `POST`   | `/api/embed`                             | Embed pending items                                               |
| `GET`    | `/api/sources`                           | List active sources with item counts                              |
| `POST`   | `/api/sources`                           | Add a source (validates first)                                    |
| `PATCH`  | `/api/sources/:id`                       | Toggle active state                                               |
| `DELETE` | `/api/sources/:id`                       | Remove a source                                                   |
| `GET`    | `/api/sources/catalog`                   | Curated feed catalog                                              |
| `POST`   | `/api/sources/validate`                  | Probe a URL for validity                                          |

## Ranking

Items are scored as `α·cosine(taste, item) + β·freshness + γ·source_affinity`, then re-ranked with MMR for diversity and a small exploration quota. The taste vector and source affinities are rebuilt from feedback events, each weighted by event type and decayed with a 30-day half-life so recent feedback matters more.

## Configuration

Source config lives in `config/sources.json` but the database is authoritative. On first ingest, seed sources are inserted if the DB is empty. After that, manage sources through the web UI or API.

The curated catalog in `config/feed-catalog.json` is organized by category (Engineering, AI, Video, Music, Social, etc.) and accessible via the web UI for one-click adds.

The SQLite schema is managed by Drizzle migrations in `packages/core/drizzle`, applied automatically on first import (and via `pnpm db:init`). After editing `packages/core/src/db/schema.ts`, run `pnpm db:generate` and restart. Set `XTRA_DB` to point at a different database file.

## Mobile

The Expo app is a LAN client: it reuses the Hono API and never runs ingestion or embeddings itself. The server binds to `127.0.0.1` by default; to reach it from a phone:

1. `pnpm api:token` — generate `data/api-token`.
2. `HOST=0.0.0.0 pnpm dev:server` — listen on the LAN.
3. `pnpm pair` — scan the printed QR (or enter the URL/token manually in the app).
4. `pnpm dev:mobile` — start Expo.

When the server listens on a LAN address it loads `data/api-token` (or `XTRA_API_TOKEN`) and requires `Authorization: Bearer <token>` on every `/api/*` route except `/api/health`. Loopback mode stays open for the local web UI unless `XTRA_API_TOKEN` is set. Traffic is plain HTTP on your LAN, so use this only on a trusted network.

Status: M5 — feature-complete for v1. EAS build profiles, bundle identifiers (`com.xtra.mobile` placeholders), and branded icons/splash are configured.

Build with EAS (requires an Expo account):

```bash
pnpm eas:login            # once
pnpm eas:init             # once, links an EAS project
pnpm mobile:build:android # preview APK
pnpm mobile:build:ios     # production build
```

## License

MIT
