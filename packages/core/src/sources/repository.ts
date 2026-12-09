import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { count, eq } from "drizzle-orm";
import {
  isSourceKind,
  loadAllSources,
  type SourceConfig,
  type SourceKind,
} from "../config.js";
import { db } from "../db/index.js";
import { items, sources } from "../db/schema.js";
import { ingestFeed } from "../ingest/feed.js";
import { ingestHackerNews } from "../ingest/hackernews.js";
import { ingestMarkdownIndex } from "../ingest/markdown.js";
import type { NormalizedItem } from "../ingest/types.js";
import { ingestYoutube } from "../ingest/youtube.js";

export interface SourceRow {
  id: number;
  name: string;
  type: SourceKind;
  url: string;
  active: boolean;
  itemCount: number;
  category: string | null;
}

export interface ActiveSource extends SourceConfig {
  id: number;
  category: string | null;
}

export interface CatalogFeed {
  name: string;
  type: SourceKind;
  url: string;
  note?: string;
}

export interface CatalogCategory {
  name: string;
  feeds: CatalogFeed[];
}

interface CatalogFile {
  categories: CatalogCategory[];
}

const catalogPath = resolve(
  import.meta.dirname,
  "../../../../config/feed-catalog.json",
);

export function loadCatalog(filePath: string = catalogPath): CatalogCategory[] {
  const raw = readFileSync(filePath, "utf8");
  const parsed = JSON.parse(raw) as CatalogFile;
  return parsed.categories;
}

function findCategoryForUrl(url: string): string | null {
  const categories = loadCatalog();
  const normalizedUrl = url.trim().replace(/\/+$/, "").toLowerCase();
  for (const category of categories) {
    for (const feed of category.feeds) {
      const feedUrl = feed.url.trim().replace(/\/+$/, "").toLowerCase();
      if (feedUrl === normalizedUrl) {
        return category.name;
      }
    }
  }
  return null;
}

export function seedSourcesIfEmpty(
  configs: SourceConfig[] = loadAllSources(),
): void {
  const existing =
    db.select({ value: count() }).from(sources).all()[0]?.value ?? 0;
  if (existing > 0) return;

  for (const cfg of configs) {
    const category = findCategoryForUrl(cfg.url);
    db.insert(sources)
      .values({
        type: cfg.type,
        name: cfg.name,
        url: cfg.url,
        active: cfg.active,
        category,
      })
      .onConflictDoNothing()
      .run();
  }
}

export function listSources(): SourceRow[] {
  const rows = db
    .select({
      id: sources.id,
      name: sources.name,
      type: sources.type,
      url: sources.url,
      active: sources.active,
      category: sources.category,
      itemCount: count(items.id),
    })
    .from(sources)
    .leftJoin(items, eq(items.sourceId, sources.id))
    .groupBy(sources.id)
    .orderBy(sources.id)
    .all();

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    type: row.type as SourceKind,
    url: row.url,
    active: Boolean(row.active),
    itemCount: Number(row.itemCount),
    category: row.category ?? null,
  }));
}

export function getActiveSources(): ActiveSource[] {
  return db
    .select({
      id: sources.id,
      type: sources.type,
      name: sources.name,
      url: sources.url,
      active: sources.active,
      category: sources.category,
    })
    .from(sources)
    .where(eq(sources.active, true))
    .orderBy(sources.id)
    .all()
    .map((row) => ({
      id: row.id,
      type: row.type as SourceKind,
      name: row.name,
      url: row.url,
      active: true,
      category: row.category ?? null,
    }));
}

export function setSourceActive(id: number, active: boolean): SourceRow | null {
  db.update(sources).set({ active }).where(eq(sources.id, id)).run();
  return listSources().find((row) => row.id === id) ?? null;
}

export function setSourceCategory(
  id: number,
  category: string | null,
): SourceRow | null {
  db.update(sources)
    .set({ category: category?.trim() || null })
    .where(eq(sources.id, id))
    .run();
  return listSources().find((row) => row.id === id) ?? null;
}

export interface AddSourceInput {
  name: string;
  type: string;
  url: string;
  category?: string | null;
}

export function addSource(input: AddSourceInput): SourceRow {
  const name = input.name.trim();
  const url = input.url.trim();

  if (!name) throw new Error("name is required");
  if (!url) throw new Error("url is required");
  if (!isSourceKind(input.type)) {
    throw new Error(`unknown source type: ${input.type}`);
  }

  const existing = db
    .select({ id: sources.id })
    .from(sources)
    .where(eq(sources.url, url))
    .all()[0];
  if (existing) throw new Error("a source with this URL already exists");

  const category = input.category?.trim() || findCategoryForUrl(url);

  const result = db
    .insert(sources)
    .values({ name, type: input.type, url, active: true, category })
    .run();

  const id = Number(result.lastInsertRowid);
  return {
    id,
    name,
    type: input.type,
    url,
    active: true,
    itemCount: 0,
    category,
  };
}

export function removeSource(id: number): boolean {
  const existing = db
    .select({ id: sources.id })
    .from(sources)
    .where(eq(sources.id, id))
    .all()[0];
  if (!existing) return false;

  db.update(items).set({ sourceId: null }).where(eq(items.sourceId, id)).run();
  db.delete(sources).where(eq(sources.id, id)).run();
  return true;
}

export interface ValidateResult {
  ok: boolean;
  sampleTitle?: string;
  error?: string;
}

async function probe(type: SourceKind, url: string): Promise<NormalizedItem[]> {
  const cfg: SourceConfig = { type, name: "probe", url, active: true };
  if (type === "hackernews") return ingestHackerNews(cfg, 3);
  if (type === "markdown-index") return ingestMarkdownIndex(cfg, 3);
  if (type === "youtube") return ingestYoutube(cfg, 3);
  return ingestFeed(cfg, 3);
}

export async function validateSource(
  url: string,
  type: string,
): Promise<ValidateResult> {
  if (!isSourceKind(type)) {
    return { ok: false, error: `unknown source type: ${type}` };
  }
  try {
    const list = await probe(type, url.trim());
    if (list.length === 0) {
      return { ok: false, error: "no items could be parsed from this source" };
    }
    return { ok: true, sampleTitle: list[0]?.title };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
