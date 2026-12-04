# Plan: "Xtra" — a local-first personal recommender you own

## Vision
Ingest tech/news content yourself, learn your taste from your own feedback, and rank it with code you control. No accounts, no cloud, no platform algorithm. One SQLite file = your whole taste graph.

## Recommended stack (TypeScript-first)
- **Monorepo** with `pnpm` workspaces
- **Node/TS** for ingestion + recommendation (no Python needed for v1)
- **SQLite + Drizzle ORM** — local, inspectable, trivially backed up
- **transformers.js** running `all-MiniLM-L6-v2` locally (384-dim embeddings, no API keys)
- **Hono** (on Node) for the local API + static hosting
- **Vite + React** for the local web UI
- Python becomes optional later only if we add heavier learning-to-rank

**Why:** your TS strength means faster iteration, and this v1 is fundamentally embeddings + cosine similarity + a feedback loop — not deep ML. Brute-force cosine over ~100k items is fine; we avoid a vector DB until it's actually needed. Hono keeps the server tiny (no Next.js SSR/RSC machinery) while staying close to the Express mental model, and Vite + React matches your React Native instincts.

## Architecture
```
sources (RSS/HN/arXiv)
   │  ingest + normalize
   ▼
SQLite: items(+embedding), sources, events, profile
   │  embed (local ONNX)
   ▼
Ranking: similarity + freshness + diversity
   │
   ▼
Hono API  ◄──────►  Vite + React feed
   ▲                   feedback (like/save/open/dwell)
   └────────► updates taste profile
```

## Monorepo layout
```
xtra/
├─ pnpm-workspace.yaml
├─ packages/core/          # db schema, ingestion, embeddings, ranking
│  └─ src/{db,ingest,embed,rank,profile}.ts
├─ apps/server/            # Hono API + static hosting
│  └─ src/index.ts
├─ apps/web/               # Vite + React
│  └─ src/{App.tsx,api.ts}
└─ config/                 # feed source list
```

## Hono API endpoints (v1)
- `GET  /api/feed?limit=` — ranked items
- `POST /api/fetch` — run ingestion
- `POST /api/events` — record like/dislike/save/open/dwell
- `GET  /api/items/:id` — item detail + "why am I seeing this?"
- `GET  /api/profile` — current taste vector summary (debug/inspect)
- static: serve `apps/web/dist` via Hono static middleware

## Data model
- `sources(id, type, url, name, active)`
- `items(id, url, title, source_id, author, published_at, summary, content, embedding BLOB, fetched_at)`
- `events(id, item_id, type, value, created_at)` — type: like/dislike/save/open/dwell/read
- `profile(id, vector BLOB, weights JSON, updated_at)`

## Recommendation approach (v1)
- Normalize item embeddings.
- **Taste vector** `t = normalize(Σ positive·e − Σ negative·e + implicit·e)` — updated incrementally from events.
- **Score** = `α·cosine(e, t) + β·freshness_decay + γ·source_prior`
- **Diversity/exploration:** MMR re-rank + ε-greedy sampling so you don't get a filter bubble.
- Cold start: seed with ~10 explicit likes (or import later).

## Phased build
1. **Phase 0** — scaffold monorepo, SQLite schema, config file for feeds
2. **Phase 1** — ingestion (RSS + HN first), dedupe, content extraction
3. **Phase 2** — local embeddings + content-based ranking CLI
4. **Phase 3** — feedback events + live profile updates
5. **Phase 4** — Vite + React feed UI (Hono API): like/save/open, "why am I seeing this?"
6. **Phase 5** — freshness, diversity, exploration, daily digest
7. **Phase 6 (later)** — import history, more sources, music/movies domains, wrap as React Native app

## Risks / tradeoffs
- MiniLM quality < cloud embeddings (acceptable for v1, swappable via provider interface)
- Cold start (mitigate with explicit seeding)
- RSS/HTML extraction is messy (`@mozilla/readability` helps)
- First embedding run needs model download + compute (one-time)

## Success criteria for v1
- One command fetches feeds, embeds, and serves `localhost` feed
- Liking/saving visibly changes future rankings
- Everything lives in a single local SQLite file you can inspect

## Open items before implementation
1. Starter feed list / sources: default to Hacker News + a few RSS blogs + arXiv (extend `config/sources.json`).
