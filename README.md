# Xtra

A local-first personal content recommender you own. Ingest articles, blog posts, YouTube videos, and social feeds — learn your taste from your own feedback, and rank it all with code you control. No accounts, no cloud, no platform algorithm.

One SQLite file = your whole taste graph.

## Features

- **Multi-source ingestion** — RSS/Atom, Hacker News, arXiv, YouTube, Markdown-index blogs
- **Local embeddings** — `all-MiniLM-L6-v2` (384-dim) via `@huggingface/transformers`, no API keys
- **Feedback-driven ranking** — cosine similarity + freshness decay + MMR diversity + exploration slots
- **Interactive web UI** — like/save/dislike, dwell tracking, "why am I seeing this?" explanations
- **Curated feed catalog** — 40+ verified feeds across engineering, AI, design, music, and social
- **Daily digest** — auto-generated HTML summary of top-ranked items
- **Single-file database** — `data/xtra.sqlite`, trivially backed up and inspectable

## Stack

| Layer | Tech |
|-------|------|
| Monorepo | pnpm workspaces |
| Database | SQLite + Drizzle ORM |
| Ingestion | rss-parser, Readability.js, linkedom |
| Embeddings | `@huggingface/transformers` (local ONNX) |
| API | Hono (Node) |
| UI | Vite + React |

## Quick Start

```bash
pnpm install
pnpm db:push          # create SQLite tables
pnpm ingest           # fetch all active sources
pnpm embed            # embed new items (downloads model on first run)
pnpm dev              # start API + web UI on http://localhost:3000
```

## Commands

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start Hono API (port 3000) + Vite web (port 5173) |
| `pnpm build` | Type-check and build all packages |
| `pnpm typecheck` | Type-check without emitting |
| `pnpm ingest` | Fetch feeds (supports `-- --no-extract` to skip content extraction) |
| `pnpm embed` | Generate embeddings for unembedded items |
| `pnpm rank` | Print ranked feed to stdout |
| `pnpm digest` | Generate `data/digest-YYYY-MM-DD.html` |
| `pnpm db:push` | Apply schema changes to SQLite |

## Project Structure

```
xtra/
├── packages/core/        # db schema, ingestion, embeddings, ranking, digest
│   └── src/
│       ├── db/           # Drizzle schema + connection
│       ├── ingest/       # feed, hackernews, youtube, markdown-index, extract
│       ├── embed/        # local MiniLM embedding pipeline
│       ├── rank/         # cosine + freshness + MMR + exploration
│       ├── profile/      # weighted event accumulation
│       ├── digest/       # daily HTML digest
│       └── sources/      # source CRUD + catalog + validation
├── apps/server/          # Hono API server
├── apps/web/             # Vite + React UI
└── config/
    ├── sources.json      # seed sources (config is seed, DB is truth)
    └── feed-catalog.json # curated ~40 verified feeds by category
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/feed?limit=` | Ranked items for current profile |
| `GET` | `/api/items/:id` | Item detail + "why am I seeing this?" |
| `POST` | `/api/events` | Record feedback (like/dislike/save/open/dwell/read) |
| `GET` | `/api/profile` | Current taste vector (debug) |
| `POST` | `/api/fetch` | Run ingestion for all active sources |
| `POST` | `/api/embed` | Embed pending items |
| `GET` | `/api/sources` | List active sources with item counts |
| `POST` | `/api/sources` | Add a source (validates first) |
| `PATCH` | `/api/sources/:id` | Toggle active state |
| `DELETE` | `/api/sources/:id` | Remove a source |
| `GET` | `/api/sources/catalog` | Curated feed catalog |
| `POST` | `/api/sources/validate` | Probe a URL for validity |

## Configuration

Source config lives in `config/sources.json` but the database is authoritative. On first ingest, seed sources are inserted if the DB is empty. After that, manage sources through the web UI or API.

The curated catalog in `config/feed-catalog.json` is organized by category (Engineering, AI, Video, Music, Social, etc.) and accessible via the web UI for one-click adds.

## License

MIT
