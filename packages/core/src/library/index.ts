import { desc, eq, inArray } from "drizzle-orm";
import { db } from "../db/index.js";
import { events, items, sources } from "../db/schema.js";

export interface LibraryItem {
  id: number;
  title: string;
  url: string;
  sourceId: number | null;
  sourceName: string | null;
  publishedAt: Date | null;
  at: Date;
}

function dedupe(rows: LibraryItem[], limit: number): LibraryItem[] {
  const seen = new Set<number>();
  const result: LibraryItem[] = [];
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    result.push(row);
    if (result.length >= limit) break;
  }
  return result;
}

function listByEventTypes(types: string[], limit: number): LibraryItem[] {
  const rows = db
    .select({
      id: items.id,
      title: items.title,
      url: items.url,
      sourceId: items.sourceId,
      sourceName: sources.name,
      publishedAt: items.publishedAt,
      at: events.createdAt,
    })
    .from(events)
    .innerJoin(items, eq(events.itemId, items.id))
    .leftJoin(sources, eq(items.sourceId, sources.id))
    .where(inArray(events.type, types))
    .orderBy(desc(events.createdAt))
    .all();

  return dedupe(rows, limit);
}

export function listSavedItems(limit = 50): LibraryItem[] {
  return listByEventTypes(["save"], limit);
}

export function listHistoryItems(limit = 50): LibraryItem[] {
  return listByEventTypes(["open", "seen"], limit);
}

export function getSeenItemIds(): Set<number> {
  const rows = db
    .selectDistinct({ itemId: events.itemId })
    .from(events)
    .where(eq(events.type, "seen"))
    .all();
  return new Set(rows.map((row) => row.itemId));
}
