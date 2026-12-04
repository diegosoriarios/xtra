import { eq, inArray } from "drizzle-orm";
import { db } from "../db/index.js";
import { items, sources, type NewItem } from "../db/schema.js";
import type { SourceConfig } from "../config.js";
import type { NormalizedItem } from "./types.js";

export function syncSources(configs: SourceConfig[]): Map<string, number> {
  const ids = new Map<string, number>();
  for (const cfg of configs) {
    const existing = db
      .select({ id: sources.id })
      .from(sources)
      .where(eq(sources.url, cfg.url))
      .all()[0];

    if (existing) {
      ids.set(cfg.url, existing.id);
      continue;
    }

    const result = db
      .insert(sources)
      .values({ type: cfg.type, url: cfg.url, name: cfg.name, active: true })
      .run();
    ids.set(cfg.url, Number(result.lastInsertRowid));
  }
  return ids;
}

export function existingUrls(urls: string[]): Set<string> {
  if (urls.length === 0) return new Set();
  const rows = db
    .select({ url: items.url })
    .from(items)
    .where(inArray(items.url, urls))
    .all();
  return new Set(rows.map((row) => row.url));
}

export function insertItems(
  sourceId: number | null,
  list: NormalizedItem[],
): { inserted: number; skipped: number } {
  const seen = new Set<string>();
  const now = new Date();
  let inserted = 0;

  for (const item of list) {
    if (!item.url || seen.has(item.url)) continue;
    seen.add(item.url);

    const row: NewItem = {
      url: item.url,
      title: item.title,
      sourceId,
      author: item.author ?? null,
      publishedAt: item.publishedAt ?? null,
      summary: item.summary ?? null,
      content: item.content ?? null,
      fetchedAt: now,
    };

    const result = db.insert(items).values(row).onConflictDoNothing().run();
    inserted += result.changes;
  }

  return { inserted, skipped: list.length - inserted };
}
