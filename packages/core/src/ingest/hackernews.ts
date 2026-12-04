import type { SourceConfig } from "../config.js";
import type { NormalizedItem } from "./types.js";
import { htmlToText } from "./extract.js";

interface HnItem {
  id: number;
  deleted?: boolean;
  dead?: boolean;
  type?: string;
  by?: string;
  time?: number;
  title?: string;
  url?: string;
  text?: string;
}

const USER_AGENT = "Xtra/0.1 (+local; personal feed)";

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { "user-agent": USER_AGENT },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function ingestHackerNews(
  source: SourceConfig,
  count: number,
): Promise<NormalizedItem[]> {
  const base = source.url.replace(/\/$/, "");
  const ids = await getJson<number[]>(`${base}/topstories.json`);
  if (!Array.isArray(ids)) throw new Error("could not load topstories");

  const details = await Promise.all(
    ids.slice(0, count).map((id) => getJson<HnItem>(`${base}/item/${id}.json`)),
  );

  const normalized: NormalizedItem[] = [];
  for (const item of details) {
    if (!item || item.deleted || item.dead || !item.title) continue;

    const url = item.url ?? `https://news.ycombinator.com/item?id=${item.id}`;
    const text = htmlToText(item.text);

    normalized.push({
      url,
      title: item.title,
      author: item.by ?? null,
      publishedAt: item.time ? new Date(item.time * 1000) : null,
      summary: text.length > 0 ? text.slice(0, 600) : null,
      content: text.length > 0 ? text : null,
    });
  }

  return normalized;
}
