import type { SourceConfig } from "../config.js";
import { fetchWithRetry } from "./http.js";
import type { NormalizedItem } from "./types.js";

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Xtra/0.1 (+local; personal feed)";

const LINE_PATTERN =
  /^\s*-\s*\[(.+?)\]\((https?:\/\/[^\s)]+)\)\s*\(([^,]+),\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\)\s*:?\s*(.*)$/;

function parseDate(month: string, day: string, year: string): Date | null {
  const m = Number(month);
  const d = Number(day);
  const y = Number(year);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function ingestMarkdownIndex(
  source: SourceConfig,
  limit: number,
): Promise<NormalizedItem[]> {
  const res = await fetchWithRetry(
    source.url,
    {
      headers: {
        "user-agent": USER_AGENT,
        accept: "text/markdown, text/plain, */*",
      },
      redirect: "follow",
    },
    { timeoutMs: 20_000 },
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const text = await res.text();
  const items: NormalizedItem[] = [];
  const seen = new Set<string>();

  for (const line of text.split(/\r?\n/)) {
    const match = LINE_PATTERN.exec(line);
    if (!match) continue;

    const [, title, url, , month, day, year, description] = match;
    if (!title || !url) continue;
    if (!/\/blog\//.test(url)) continue;
    if (seen.has(url)) continue;
    seen.add(url);

    items.push({
      url,
      title: title.trim(),
      author: source.name,
      publishedAt: parseDate(month ?? "", day ?? "", year ?? ""),
      summary: description?.trim() || null,
      content: null,
    });

    if (items.length >= limit) break;
  }

  return items;
}
