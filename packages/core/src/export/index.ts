import { copyFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { eq } from "drizzle-orm";
import { parseHTML } from "linkedom";
import { db, dbPath } from "../db/index.js";
import type { NewItem } from "../db/schema.js";
import { events, items, profile, sources } from "../db/schema.js";
import { embedPendingItems } from "../embed/store.js";

const EXPORT_VERSION = 1;

export interface ExportData {
  version: number;
  exportedAt: string;
  sources: Array<{
    id: number;
    type: string;
    url: string;
    name: string;
    active: boolean;
    category: string | null;
  }>;
  items: Array<{
    id: number;
    url: string;
    title: string;
    sourceId: number | null;
    author: string | null;
    publishedAt: string | null;
    summary: string | null;
    content: string | null;
    contentHtml: string | null;
    fetchedAt: string;
  }>;
  events: Array<{
    id: number;
    itemId: number;
    type: string;
    value: number;
    createdAt: string;
  }>;
  profile: {
    id: number;
    vector: Buffer | null;
    weights: string | null;
    contributors: number;
    updatedAt: string | null;
  } | null;
}

export interface ExportResult {
  path: string;
  sourceCount: number;
  itemCount: number;
  eventCount: number;
}

export function exportToJson(): ExportResult {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const exportPath = resolve(dbPath, "..", `xtra-export-${dateStr}.json`);

  const sourceRows = db.select().from(sources).all();
  const itemRows = db.select().from(items).all();
  const eventRows = db.select().from(events).all();
  const profileRow = db.select().from(profile).all()[0] ?? null;

  const exportData: ExportData = {
    version: EXPORT_VERSION,
    exportedAt: now.toISOString(),
    sources: sourceRows.map((s) => ({
      id: s.id,
      type: s.type,
      url: s.url,
      name: s.name,
      active: Boolean(s.active),
      category: s.category,
    })),
    items: itemRows.map((i) => ({
      id: i.id,
      url: i.url,
      title: i.title,
      sourceId: i.sourceId,
      author: i.author,
      publishedAt: i.publishedAt?.toISOString() ?? null,
      summary: i.summary,
      content: i.content,
      contentHtml: i.contentHtml,
      fetchedAt: i.fetchedAt.toISOString(),
    })),
    events: eventRows.map((e) => ({
      id: e.id,
      itemId: e.itemId,
      type: e.type,
      value: e.value,
      createdAt: e.createdAt.toISOString(),
    })),
    profile: profileRow
      ? {
          id: profileRow.id,
          vector: profileRow.vector,
          weights: profileRow.weights,
          contributors: profileRow.contributors,
          updatedAt: profileRow.updatedAt?.toISOString() ?? null,
        }
      : null,
  };

  writeFileSync(exportPath, JSON.stringify(exportData, null, 2));

  return {
    path: exportPath,
    sourceCount: sourceRows.length,
    itemCount: itemRows.length,
    eventCount: eventRows.length,
  };
}

export function exportSqlite(): string {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const exportPath = resolve(dbPath, "..", `xtra-export-${dateStr}.sqlite`);
  copyFileSync(dbPath, exportPath);
  return exportPath;
}

export interface ImportResult {
  sourcesInserted: number;
  itemsInserted: number;
  eventsInserted: number;
  skipped: number;
}

export function importFromJson(json: string): ImportResult {
  const data = JSON.parse(json) as ExportData;

  if (data.version !== EXPORT_VERSION) {
    throw new Error(
      `Unsupported export version: ${data.version}. Expected: ${EXPORT_VERSION}`,
    );
  }

  const existingSourceUrls = new Set(
    db
      .select({ url: sources.url })
      .from(sources)
      .all()
      .map((s) => s.url),
  );
  const existingItemUrls = new Set(
    db
      .select({ url: items.url })
      .from(items)
      .all()
      .map((i) => i.url),
  );

  let sourcesInserted = 0;
  let itemsInserted = 0;
  let eventsInserted = 0;
  let skipped = 0;

  const sourceIdMap = new Map<number, number>();

  for (const source of data.sources) {
    if (existingSourceUrls.has(source.url)) {
      skipped++;
      continue;
    }
    const result = db
      .insert(sources)
      .values({
        type: source.type,
        url: source.url,
        name: source.name,
        active: source.active,
        category: source.category,
      })
      .run();
    sourceIdMap.set(source.id, Number(result.lastInsertRowid));
    sourcesInserted++;
  }

  const itemIdMap = new Map<number, number>();

  for (const item of data.items) {
    if (existingItemUrls.has(item.url)) {
      const existing = db
        .select({ id: items.id })
        .from(items)
        .where(eq(items.url, item.url))
        .all()[0];
      if (existing) {
        itemIdMap.set(item.id, existing.id);
      }
      skipped++;
      continue;
    }
    const mappedSourceId = item.sourceId
      ? (sourceIdMap.get(item.sourceId) ?? null)
      : null;

    const newItem: NewItem = {
      url: item.url,
      title: item.title,
      sourceId: mappedSourceId,
      author: item.author,
      publishedAt: item.publishedAt ? new Date(item.publishedAt) : null,
      summary: item.summary,
      content: item.content,
      contentHtml: item.contentHtml,
      fetchedAt: new Date(item.fetchedAt),
    };
    const result = db.insert(items).values(newItem).run();
    itemIdMap.set(item.id, Number(result.lastInsertRowid));
    itemsInserted++;
  }

  for (const event of data.events) {
    const mappedItemId = itemIdMap.get(event.itemId);
    if (!mappedItemId) {
      continue;
    }
    db.insert(events)
      .values({
        itemId: mappedItemId,
        type: event.type,
        value: event.value,
        createdAt: new Date(event.createdAt),
      })
      .run();
    eventsInserted++;
  }

  if (data.profile) {
    const profileData = {
      id: data.profile.id,
      vector: data.profile.vector,
      weights: data.profile.weights,
      contributors: data.profile.contributors,
      updatedAt: data.profile.updatedAt
        ? new Date(data.profile.updatedAt)
        : new Date(),
    };
    db.insert(profile)
      .values(profileData)
      .onConflictDoUpdate({
        target: profile.id,
        set: {
          vector: data.profile.vector,
          weights: data.profile.weights,
          contributors: data.profile.contributors,
          updatedAt: data.profile.updatedAt
            ? new Date(data.profile.updatedAt)
            : new Date(),
        },
      })
      .run();
  }

  return { sourcesInserted, itemsInserted, eventsInserted, skipped };
}

export function importOpml(xml: string): ImportResult {
  const { document } = parseHTML(xml);
  const outlines = document.querySelectorAll("outline[xmlUrl]");

  const existingUrls = new Set(
    db
      .select({ url: sources.url })
      .from(sources)
      .all()
      .map((s) => s.url),
  );

  let sourcesInserted = 0;
  let skipped = 0;

  for (const outline of outlines) {
    const url = outline.getAttribute("xmlUrl");
    const name =
      outline.getAttribute("text") ??
      outline.getAttribute("title") ??
      url ??
      "Unknown";
    const category =
      outline.parentElement?.getAttribute("text") ??
      outline.parentElement?.getAttribute("title") ??
      null;

    if (!url || existingUrls.has(url)) {
      skipped++;
      continue;
    }

    db.insert(sources)
      .values({
        type: "rss",
        url,
        name,
        active: true,
        category,
      })
      .run();
    existingUrls.add(url);
    sourcesInserted++;
  }

  return {
    sourcesInserted,
    itemsInserted: 0,
    eventsInserted: 0,
    skipped,
  };
}

export interface PocketImportRow {
  url: string;
  title?: string;
  time_added?: string;
  tags?: string;
}

export function importPocketCsv(csv: string): ImportResult {
  const lines = csv.trim().split("\n");
  if (lines.length === 0) {
    return {
      sourcesInserted: 0,
      itemsInserted: 0,
      eventsInserted: 0,
      skipped: 0,
    };
  }

  const header = parseCsvLine(lines[0] ?? "");
  const urlIdx = header.findIndex((h) => h.toLowerCase() === "url");
  const titleIdx = header.findIndex((h) => h.toLowerCase() === "title");
  const timeIdx = header.findIndex((h) => h.toLowerCase() === "time_added");

  if (urlIdx === -1) {
    throw new Error("Pocket CSV must have a 'url' column");
  }

  const existingUrls = new Set(
    db
      .select({ url: items.url })
      .from(items)
      .all()
      .map((i) => i.url),
  );

  let itemsInserted = 0;
  let eventsInserted = 0;
  let skipped = 0;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const cols = parseCsvLine(line);
    const url = cols[urlIdx];
    if (!url) continue;

    if (existingUrls.has(url)) {
      skipped++;
      continue;
    }

    const title = titleIdx !== -1 ? cols[titleIdx] : url;
    const timeAdded = timeIdx !== -1 ? cols[timeIdx] : null;

    const result = db
      .insert(items)
      .values({
        url,
        title: title ?? url,
        sourceId: null,
        author: null,
        publishedAt: timeAdded ? new Date(Number(timeAdded) * 1000) : null,
        summary: null,
        content: null,
        contentHtml: null,
        fetchedAt: new Date(),
      })
      .run();

    const itemId = Number(result.lastInsertRowid);
    db.insert(events)
      .values({
        itemId,
        type: "save",
        value: 0,
        createdAt: timeAdded ? new Date(Number(timeAdded) * 1000) : new Date(),
      })
      .run();

    existingUrls.add(url);
    itemsInserted++;
    eventsInserted++;
  }

  return { sourcesInserted: 0, itemsInserted, eventsInserted, skipped };
}

export function importInstapaperCsv(csv: string): ImportResult {
  const lines = csv.trim().split("\n");
  if (lines.length === 0) {
    return {
      sourcesInserted: 0,
      itemsInserted: 0,
      eventsInserted: 0,
      skipped: 0,
    };
  }

  const header = parseCsvLine(lines[0] ?? "");
  const urlIdx = header.findIndex((h) => h.toLowerCase() === "url");
  const titleIdx = header.findIndex((h) => h.toLowerCase() === "title");
  const timeIdx = header.findIndex(
    (h) => h.toLowerCase() === "timestamp" || h.toLowerCase() === "added_time",
  );

  if (urlIdx === -1) {
    throw new Error("Instapaper CSV must have a 'URL' column");
  }

  const existingUrls = new Set(
    db
      .select({ url: items.url })
      .from(items)
      .all()
      .map((i) => i.url),
  );

  let itemsInserted = 0;
  let eventsInserted = 0;
  let skipped = 0;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const cols = parseCsvLine(line);
    const url = cols[urlIdx];
    if (!url) continue;

    if (existingUrls.has(url)) {
      skipped++;
      continue;
    }

    const title = titleIdx !== -1 ? cols[titleIdx] : url;
    const timestamp = timeIdx !== -1 ? cols[timeIdx] : null;

    const result = db
      .insert(items)
      .values({
        url,
        title: title ?? url,
        sourceId: null,
        author: null,
        publishedAt: timestamp ? new Date(timestamp) : null,
        summary: null,
        content: null,
        contentHtml: null,
        fetchedAt: new Date(),
      })
      .run();

    const itemId = Number(result.lastInsertRowid);
    db.insert(events)
      .values({
        itemId,
        type: "save",
        value: 0,
        createdAt: timestamp ? new Date(timestamp) : new Date(),
      })
      .run();

    existingUrls.add(url);
    itemsInserted++;
    eventsInserted++;
  }

  return { sourcesInserted: 0, itemsInserted, eventsInserted, skipped };
}

export interface ReadwiseHighlight {
  text: string;
  url?: string;
  title?: string;
  author?: string;
  highlighted_at?: string;
  source_type?: string;
}

export interface ReadwiseExport {
  highlights?: ReadwiseHighlight[];
}

export function importReadwiseJson(json: string): ImportResult {
  const data = JSON.parse(json) as ReadwiseExport;
  const highlights = data.highlights ?? [];

  const existingUrls = new Set(
    db
      .select({ url: items.url })
      .from(items)
      .all()
      .map((i) => i.url),
  );

  let itemsInserted = 0;
  let eventsInserted = 0;
  let skipped = 0;

  const urlToItem = new Map<string, number>();

  for (const highlight of highlights) {
    const url = highlight.url;
    if (!url) continue;

    if (existingUrls.has(url)) {
      const existing = db
        .select({ id: items.id })
        .from(items)
        .where(eq(items.url, url))
        .all()[0];
      if (existing) {
        urlToItem.set(url, existing.id);
      }
      skipped++;
      continue;
    }

    if (urlToItem.has(url)) {
      continue;
    }

    const title = highlight.title ?? url;
    const author = highlight.author ?? null;
    const highlightedAt = highlight.highlighted_at
      ? new Date(highlight.highlighted_at)
      : null;

    const result = db
      .insert(items)
      .values({
        url,
        title,
        sourceId: null,
        author,
        publishedAt: highlightedAt,
        summary: highlight.text?.slice(0, 600) ?? null,
        content: highlight.text ?? null,
        contentHtml: null,
        fetchedAt: new Date(),
      })
      .run();

    const itemId = Number(result.lastInsertRowid);
    urlToItem.set(url, itemId);
    existingUrls.add(url);
    itemsInserted++;

    db.insert(events)
      .values({
        itemId,
        type: "save",
        value: 0,
        createdAt: highlightedAt ?? new Date(),
      })
      .run();
    eventsInserted++;
  }

  return { sourcesInserted: 0, itemsInserted, eventsInserted, skipped };
}

export function importBookmarksHtml(html: string): ImportResult {
  const { document } = parseHTML(html);
  const links = document.querySelectorAll("a[href]");

  const existingUrls = new Set(
    db
      .select({ url: items.url })
      .from(items)
      .all()
      .map((i) => i.url),
  );

  let itemsInserted = 0;
  let skipped = 0;

  for (const link of links) {
    const url = link.getAttribute("href");
    if (!url?.startsWith("http")) continue;

    if (existingUrls.has(url)) {
      skipped++;
      continue;
    }

    const title = link.textContent?.trim() ?? url;

    db.insert(items)
      .values({
        url,
        title,
        sourceId: null,
        author: null,
        publishedAt: null,
        summary: null,
        content: null,
        contentHtml: null,
        fetchedAt: new Date(),
      })
      .run();

    existingUrls.add(url);
    itemsInserted++;
  }

  return { sourcesInserted: 0, itemsInserted, eventsInserted: 0, skipped };
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

export async function importAndEmbed(
  importFn: (data: string) => ImportResult,
  data: string,
): Promise<ImportResult & { embedded: number }> {
  const result = importFn(data);
  if (result.itemsInserted > 0) {
    const embedResult = await embedPendingItems();
    return { ...result, embedded: embedResult.embedded };
  }
  return { ...result, embedded: 0 };
}
