import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { serveStatic } from "@hono/node-server/serve-static";
import {
  addBlockRule,
  addSource,
  completeOnboarding,
  db,
  discoverItems,
  embedPendingItems,
  events,
  explainItem,
  exportSqlite,
  exportToJson,
  generateDigest,
  getDetailedProfile,
  getProfile,
  getSeenItemIds,
  getTasteVector,
  importBookmarksHtml,
  importFromJson,
  importInstapaperCsv,
  importOpml,
  importPocketCsv,
  importReadwiseJson,
  ingestAll,
  isOnboardingCompleted,
  isSourceKind,
  items,
  listBlockRules,
  listHistoryItems,
  listSavedItems,
  listSources,
  loadCatalog,
  rankByFreshness,
  rankByVector,
  recordEvent,
  removeBlockRule,
  removeSource,
  resetProfile,
  searchItems,
  setSourceActive,
  setSourceCategory,
  sources,
  validateSource,
} from "@xtra/core";
import { asc, inArray } from "drizzle-orm";
import { type Context, Hono } from "hono";
import { cors } from "hono/cors";
import { authMiddleware } from "./auth.js";

export interface AppOptions {
  token?: string | null;
}

async function readBody(c: Context): Promise<Record<string, unknown> | null> {
  try {
    const body = await c.req.json();
    return body && typeof body === "object"
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function parseLimit(c: Context, fallback = 50): number {
  return Math.min(Number(c.req.query("limit") ?? fallback) || fallback, 200);
}

export function createApp(options: AppOptions = {}): Hono {
  const token = options.token?.trim() || null;
  const app = new Hono();

  app.use("/api/*", cors({ allowHeaders: ["Content-Type", "Authorization"] }));
  if (token) app.use("/api/*", authMiddleware(token));

  app.get("/api/health", (c) =>
    c.json({ ok: true, name: "xtra", authRequired: token !== null }),
  );

  app.get("/api/onboarding/status", (c) => {
    return c.json({ completed: isOnboardingCompleted() });
  });

  app.post("/api/onboarding/complete", async (c) => {
    const body = await readBody(c);
    if (!body) return c.json({ error: "invalid JSON body" }, 400);

    const selectedCategories = Array.isArray(body.selectedCategories)
      ? body.selectedCategories.filter((c): c is string => typeof c === "string")
      : [];

    if (selectedCategories.length === 0) {
      return c.json({ error: "selectedCategories is required" }, 400);
    }

    try {
      const result = await completeOnboarding({ selectedCategories });
      return c.json(result);
    } catch (error) {
      return c.json(
        { error: error instanceof Error ? error.message : String(error) },
        500,
      );
    }
  });

  app.get("/api/feed", (c) => {
    const limit = Math.min(Number(c.req.query("limit") ?? 50) || 50, 200);

    const exclude = new Set<number>();
    for (const part of (c.req.query("exclude") ?? "").split(",")) {
      const id = Number(part);
      if (Number.isInteger(id) && id > 0) exclude.add(id);
    }
    if (c.req.query("includeSeen") !== "1") {
      for (const id of getSeenItemIds()) exclude.add(id);
    }

    const taste = getTasteVector();
    const ranked = taste
      ? rankByVector(taste, { limit, exclude })
      : rankByFreshness(limit, exclude);
    const rankedByProfile = taste !== null;

    const sourceNames = new Map(
      db
        .select({ id: sources.id, name: sources.name })
        .from(sources)
        .all()
        .map((row) => [row.id, row.name]),
    );

    const sourceCategories = new Map(
      db
        .select({ id: sources.id, category: sources.category })
        .from(sources)
        .all()
        .map((row) => [row.id, row.category]),
    );

    const feedback = new Map<
      number,
      { liked: boolean; disliked: boolean; saved: boolean }
    >();
    const feedbackRows = db
      .select({ itemId: events.itemId, type: events.type })
      .from(events)
      .where(inArray(events.type, ["like", "dislike", "save"]))
      .orderBy(asc(events.createdAt))
      .all();
    for (const row of feedbackRows) {
      const state = feedback.get(row.itemId) ?? {
        liked: false,
        disliked: false,
        saved: false,
      };
      if (row.type === "like") {
        state.liked = true;
        state.disliked = false;
      } else if (row.type === "dislike") {
        state.disliked = true;
        state.liked = false;
      } else if (row.type === "save") {
        state.saved = true;
      }
      feedback.set(row.itemId, state);
    }

    const result = ranked.map((item) => ({
      id: item.id,
      title: item.title,
      url: item.url,
      score: Number(item.score.toFixed(4)),
      publishedAt: item.publishedAt,
      exploration: item.exploration ?? false,
      sourceName: item.sourceId
        ? (sourceNames.get(item.sourceId) ?? null)
        : null,
      sourceCategory: item.sourceId
        ? (sourceCategories.get(item.sourceId) ?? null)
        : null,
      feedback: feedback.get(item.id) ?? {
        liked: false,
        disliked: false,
        saved: false,
      },
    }));

    return c.json({ rankedByProfile, items: result });
  });

  app.get("/api/items/:id", (c) => {
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) return c.json({ error: "invalid id" }, 400);
    const row = db
      .select()
      .from(items)
      .where(inArray(items.id, [id]))
      .all()[0];
    if (!row) return c.json({ error: "not found" }, 404);
    const { embedding: _embedding, ...rest } = row;
    return c.json({ item: rest });
  });

  app.get("/api/items/:id/read", (c) => {
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) return c.json({ error: "invalid id" }, 400);
    const row = db
      .select({
        id: items.id,
        url: items.url,
        title: items.title,
        author: items.author,
        contentHtml: items.contentHtml,
      })
      .from(items)
      .where(inArray(items.id, [id]))
      .all()[0];
    if (!row) return c.json({ error: "not found" }, 404);
    return c.json({ item: row });
  });

  app.get("/api/items/:id/explain", (c) => {
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) return c.json({ error: "invalid id" }, 400);
    const explanation = explainItem(id);
    if (!explanation) return c.json({ error: "not found" }, 404);
    return c.json({ explanation });
  });

  app.get("/api/profile", (c) => {
    const snapshot = getProfile();
    return c.json({
      profile: {
        hasVector: snapshot.vector !== null,
        dims: snapshot.vector?.length ?? 0,
        weights: snapshot.weights,
        eventCount: snapshot.eventCount,
        contributors: snapshot.contributors,
        updatedAt: snapshot.updatedAt,
      },
    });
  });

  app.get("/api/profile/detailed", (c) => {
    const detailed = getDetailedProfile();
    return c.json({ profile: detailed });
  });

  app.post("/api/profile/reset", (c) => {
    try {
      const result = resetProfile();
      return c.json(result);
    } catch (error) {
      return c.json(
        { error: error instanceof Error ? error.message : String(error) },
        500,
      );
    }
  });

  app.get("/api/saved", (c) => {
    return c.json({ items: listSavedItems(parseLimit(c)) });
  });

  app.get("/api/history", (c) => {
    return c.json({ items: listHistoryItems(parseLimit(c)) });
  });

  app.get("/api/digest", (c) => {
    const result = generateDigest({ limit: parseLimit(c, 20) });
    const html = readFileSync(result.path, "utf8");
    return c.html(html);
  });

  app.get("/api/discover", (c) => {
    const limit = Math.min(Number(c.req.query("limit") ?? 10) || 10, 50);
    try {
      const result = discoverItems({ limit });
      // Convert Map to object for JSON serialization
      const categoryEngagement: Record<string, number> = {};
      for (const [category, score] of result.categoryEngagement) {
        categoryEngagement[category] = score;
      }
      return c.json({
        items: result.items,
        categoryEngagement,
        underrepresentedCategories: result.underrepresentedCategories,
      });
    } catch (error) {
      return c.json(
        { error: error instanceof Error ? error.message : String(error) },
        500,
      );
    }
  });

  app.get("/api/sources", (c) => c.json({ sources: listSources() }));

  app.get("/api/sources/catalog", (c) => {
    const added = new Set(listSources().map((source) => source.url));
    const categories = loadCatalog().map((category) => ({
      name: category.name,
      feeds: category.feeds.map((feed) => ({
        ...feed,
        added: added.has(feed.url),
      })),
    }));
    return c.json({ categories });
  });

  app.post("/api/sources/validate", async (c) => {
    const body = await readBody(c);
    if (!body) return c.json({ error: "invalid JSON body" }, 400);
    const url = typeof body.url === "string" ? body.url : "";
    const type = typeof body.type === "string" ? body.type : "rss";
    if (!url) return c.json({ error: "url is required" }, 400);
    const result = await validateSource(url, type);
    return c.json(result, result.ok ? 200 : 400);
  });

  app.post("/api/sources", async (c) => {
    const body = await readBody(c);
    if (!body) return c.json({ error: "invalid JSON body" }, 400);

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const type = typeof body.type === "string" ? body.type : "";
    const url = typeof body.url === "string" ? body.url.trim() : "";

    if (!name || !url || !type) {
      return c.json({ error: "name, type and url are required" }, 400);
    }
    if (!isSourceKind(type)) {
      return c.json({ error: `unknown source type: ${type}` }, 400);
    }
    if (listSources().some((source) => source.url === url)) {
      return c.json({ error: "a source with this URL already exists" }, 409);
    }

    const check = await validateSource(url, type);
    if (!check.ok) {
      return c.json(
        {
          error: `could not validate feed: ${check.error ?? "unknown error"}`,
        },
        400,
      );
    }

    try {
      const source = addSource({ name, type, url });
      return c.json({ source }, 201);
    } catch (error) {
      return c.json(
        { error: error instanceof Error ? error.message : String(error) },
        400,
      );
    }
  });

  app.patch("/api/sources/:id", async (c) => {
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) return c.json({ error: "invalid id" }, 400);

    const body = await readBody(c);
    if (!body) return c.json({ error: "invalid JSON body" }, 400);

    const hasActive = typeof body.active === "boolean";
    const hasCategory =
      typeof body.category === "string" || body.category === null;

    if (!hasActive && !hasCategory) {
      return c.json({ error: "active or category is required" }, 400);
    }

    let source: Awaited<ReturnType<typeof setSourceActive>> = null;
    if (hasActive) {
      source = setSourceActive(id, body.active as boolean);
    }
    if (hasCategory) {
      source = setSourceCategory(id, body.category as string | null);
    }
    if (!source) return c.json({ error: "not found" }, 404);
    return c.json({ source });
  });

  app.delete("/api/sources/:id", (c) => {
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) return c.json({ error: "invalid id" }, 400);
    const ok = removeSource(id);
    if (!ok) return c.json({ error: "not found" }, 404);
    return c.json({ ok: true });
  });

  app.post("/api/fetch", async (c) => {
    try {
      const summary = await ingestAll();
      return c.json(summary);
    } catch (error) {
      return c.json(
        { error: error instanceof Error ? error.message : String(error) },
        500,
      );
    }
  });

  app.post("/api/embed", async (c) => {
    try {
      const summary = await embedPendingItems();
      return c.json(summary);
    } catch (error) {
      return c.json(
        { error: error instanceof Error ? error.message : String(error) },
        500,
      );
    }
  });

  app.post("/api/events", async (c) => {
    let body: { itemId?: unknown; type?: unknown; value?: unknown };
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "invalid JSON body" }, 400);
    }

    const itemId = Number(body.itemId);
    const type = typeof body.type === "string" ? body.type : "";
    const rawValue = body.value === undefined ? 0 : Number(body.value);
    const value = Number.isFinite(rawValue) ? rawValue : 0;

    if (!Number.isInteger(itemId) || type.length === 0) {
      return c.json({ error: "itemId and type are required" }, 400);
    }

    try {
      const result = recordEvent({ itemId, type, value });
      return c.json(result);
    } catch (error) {
      return c.json(
        { error: error instanceof Error ? error.message : String(error) },
        400,
      );
    }
  });

  app.get("/api/export/json", (c) => {
    try {
      const result = exportToJson();
      return c.json(result);
    } catch (error) {
      return c.json(
        { error: error instanceof Error ? error.message : String(error) },
        500,
      );
    }
  });

  app.get("/api/export/sqlite", (c) => {
    try {
      const path = exportSqlite();
      return c.json({ path });
    } catch (error) {
      return c.json(
        { error: error instanceof Error ? error.message : String(error) },
        500,
      );
    }
  });

  app.post("/api/import", async (c) => {
    let body: { format?: unknown; content?: unknown };
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "invalid JSON body" }, 400);
    }

    const format = typeof body.format === "string" ? body.format : "";
    const content = typeof body.content === "string" ? body.content : "";

    if (!format || !content) {
      return c.json({ error: "format and content are required" }, 400);
    }

    try {
      let result: {
        sourcesInserted: number;
        itemsInserted: number;
        eventsInserted: number;
        skipped: number;
      };
      switch (format) {
        case "json":
          result = importFromJson(content);
          break;
        case "opml":
          result = importOpml(content);
          break;
        case "pocket": {
          const pocketResult = await (async () => {
            const r = importPocketCsv(content);
            if (r.itemsInserted > 0) {
              const embedResult = await embedPendingItems();
              return { ...r, embedded: embedResult.embedded };
            }
            return { ...r, embedded: 0 };
          })();
          return c.json(pocketResult);
        }
        case "instapaper": {
          const instapaperResult = await (async () => {
            const r = importInstapaperCsv(content);
            if (r.itemsInserted > 0) {
              const embedResult = await embedPendingItems();
              return { ...r, embedded: embedResult.embedded };
            }
            return { ...r, embedded: 0 };
          })();
          return c.json(instapaperResult);
        }
        case "readwise": {
          const readwiseResult = await (async () => {
            const r = importReadwiseJson(content);
            if (r.itemsInserted > 0) {
              const embedResult = await embedPendingItems();
              return { ...r, embedded: embedResult.embedded };
            }
            return { ...r, embedded: 0 };
          })();
          return c.json(readwiseResult);
        }
        case "bookmarks": {
          const bookmarksResult = await (async () => {
            const r = importBookmarksHtml(content);
            if (r.itemsInserted > 0) {
              const embedResult = await embedPendingItems();
              return { ...r, embedded: embedResult.embedded };
            }
            return { ...r, embedded: 0 };
          })();
          return c.json(bookmarksResult);
        }
        default:
          return c.json({ error: `unknown format: ${format}` }, 400);
      }
      return c.json(result);
    } catch (error) {
      return c.json(
        { error: error instanceof Error ? error.message : String(error) },
        400,
      );
    }
  });

  app.get("/api/search", (c) => {
    const query = c.req.query("q") ?? "";
    const limit = Math.min(Number(c.req.query("limit") ?? 50) || 50, 200);
    if (!query.trim()) {
      return c.json({ results: [] });
    }
    try {
      const results = searchItems(query, limit);
      return c.json({ results });
    } catch (error) {
      return c.json(
        { error: error instanceof Error ? error.message : String(error) },
        500,
      );
    }
  });

  app.get("/api/block-rules", (c) => {
    return c.json({ rules: listBlockRules() });
  });

  app.post("/api/block-rules", async (c) => {
    const body = await readBody(c);
    if (!body) return c.json({ error: "invalid JSON body" }, 400);

    const type = typeof body.type === "string" ? body.type : "";
    const pattern = typeof body.pattern === "string" ? body.pattern : "";

    if (!type || !pattern) {
      return c.json({ error: "type and pattern are required" }, 400);
    }
    if (!["keyword", "source", "author"].includes(type)) {
      return c.json({ error: `invalid type: ${type}` }, 400);
    }

    try {
      const rule = addBlockRule(
        type as "keyword" | "source" | "author",
        pattern,
      );
      return c.json({ rule }, 201);
    } catch (error) {
      return c.json(
        { error: error instanceof Error ? error.message : String(error) },
        400,
      );
    }
  });

  app.delete("/api/block-rules/:id", (c) => {
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) return c.json({ error: "invalid id" }, 400);
    const ok = removeBlockRule(id);
    if (!ok) return c.json({ error: "not found" }, 404);
    return c.json({ ok: true });
  });

  const webRoot = resolve(import.meta.dirname, "../../web/dist");
  const indexHtml = resolve(webRoot, "index.html");

  app.use("/*", serveStatic({ root: webRoot }));

  app.get("*", (c) => {
    if (c.req.path.startsWith("/api/")) {
      return c.json({ error: "not found" }, 404);
    }
    if (!existsSync(indexHtml)) {
      return c.text("Xtra UI is not built. Run `pnpm build` first.", 404);
    }
    return c.html(readFileSync(indexHtml, "utf8"));
  });

  return app;
}

export const app = createApp({ token: process.env.XTRA_API_TOKEN ?? null });
