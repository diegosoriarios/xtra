import Parser from "rss-parser";
import type { SourceConfig } from "../config.js";
import { htmlToText } from "./extract.js";
import { fetchWithRetry } from "./http.js";
import type { NormalizedItem } from "./types.js";

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Xtra/0.1 (+local; personal feed)";

const parser = new Parser();

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string" || value.length === 0) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function pickString(
  record: Record<string, unknown>,
  keys: string[],
): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim().length > 0) return value;
  }
  return null;
}

export async function ingestFeed(
  source: SourceConfig,
  limit: number,
): Promise<NormalizedItem[]> {
  const res = await fetchWithRetry(
    source.url,
    {
      headers: {
        "user-agent": USER_AGENT,
        accept:
          "application/rss+xml, application/atom+xml, application/xml, text/xml",
      },
      redirect: "follow",
    },
    { timeoutMs: 20_000 },
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const xml = await res.text();
  const feed = await parser.parseString(xml);

  const normalized: NormalizedItem[] = [];
  for (const item of feed.items.slice(0, limit)) {
    const record = item as unknown as Record<string, unknown>;
    const url = pickString(record, ["link", "id", "guid"]);
    const title = pickString(record, ["title"]);
    if (!url || !title) continue;

    const rawSummary = pickString(record, [
      "contentSnippet",
      "summary",
      "content",
      "content:encoded",
    ]);
    const rawContent = pickString(record, [
      "content:encoded",
      "content",
      "summary",
    ]);

    const summary = htmlToText(rawSummary).slice(0, 600);
    const content = htmlToText(rawContent);

    normalized.push({
      url: url.trim(),
      title: htmlToText(title).slice(0, 500),
      author: pickString(record, ["creator", "author", "dc:creator"]),
      publishedAt: parseDate(record.isoDate) ?? parseDate(record.pubDate),
      summary: summary.length > 0 ? summary : null,
      content: content.length > 0 ? content : null,
    });
  }

  return normalized;
}
