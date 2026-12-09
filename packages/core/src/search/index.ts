import { sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { items, sources } from "../db/schema.js";

export interface SearchResult {
  id: number;
  url: string;
  title: string;
  sourceName: string | null;
  publishedAt: Date | null;
  summary: string | null;
  rank: number;
}

export function searchItems(query: string, limit = 50): SearchResult[] {
  if (!query.trim()) return [];

  const escapedQuery = query.replace(/"/g, '""');

  const results = db
    .select({
      id: items.id,
      url: items.url,
      title: items.title,
      sourceName: sources.name,
      publishedAt: items.publishedAt,
      summary: items.summary,
      rank: sql<number>`rank`,
    })
    .from(items)
    .leftJoin(sources, sql`${items.sourceId} = ${sources.id}`)
    .innerJoin(sql`items_fts`, sql`items_fts.rowid = ${items.id}`)
    .where(sql`items_fts MATCH ${escapedQuery}`)
    .orderBy(sql`rank`)
    .limit(limit)
    .all();

  return results.map((row) => ({
    id: row.id,
    url: row.url,
    title: row.title,
    sourceName: row.sourceName,
    publishedAt: row.publishedAt,
    summary: row.summary,
    rank: row.rank,
  }));
}

export interface SearchOptions {
  query: string;
  limit?: number;
  sourceId?: number;
  publishedAfter?: Date;
}

export function searchItemsAdvanced(options: SearchOptions): SearchResult[] {
  if (!options.query.trim()) return [];

  const escapedQuery = options.query.replace(/"/g, '""');
  const limit = options.limit ?? 50;

  let whereClause = sql`items_fts MATCH ${escapedQuery}`;

  if (options.sourceId !== undefined) {
    whereClause = sql`${whereClause} AND ${items.sourceId} = ${options.sourceId}`;
  }

  if (options.publishedAfter) {
    whereClause = sql`${whereClause} AND ${items.publishedAt} > ${options.publishedAfter}`;
  }

  const results = db
    .select({
      id: items.id,
      url: items.url,
      title: items.title,
      sourceName: sources.name,
      publishedAt: items.publishedAt,
      summary: items.summary,
      rank: sql<number>`rank`,
    })
    .from(items)
    .leftJoin(sources, sql`${items.sourceId} = ${sources.id}`)
    .innerJoin(sql`items_fts`, sql`items_fts.rowid = ${items.id}`)
    .where(whereClause)
    .orderBy(sql`rank`)
    .limit(limit)
    .all();

  return results.map((row) => ({
    id: row.id,
    url: row.url,
    title: row.title,
    sourceName: row.sourceName,
    publishedAt: row.publishedAt,
    summary: row.summary,
    rank: row.rank,
  }));
}
