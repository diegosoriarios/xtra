import { inArray } from "drizzle-orm";
import { db } from "../db/index.js";
import { items, type NewItem } from "../db/schema.js";
import type { NormalizedItem } from "./types.js";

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
      contentHtml: item.contentHtml ?? null,
      fetchedAt: now,
    };

    const result = db.insert(items).values(row).onConflictDoNothing().run();
    inserted += result.changes;
  }

  return { inserted, skipped: list.length - inserted };
}
