import Parser from "rss-parser";
import type { SourceConfig } from "../config.js";
import { htmlToText } from "./extract.js";
import { fetchWithRetry } from "./http.js";
import type { NormalizedItem } from "./types.js";

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Xtra/0.1 (+local; personal feed)";

const parser = new Parser({
  customFields: {
    item: [["media:group", "mediaGroup"]],
  },
});

const CHANNEL_ID_RE = /channel_id=(UC[\w-]{10,})/;
const ALT_LINK_RE =
  /<link[^>]+type="application\/rss\+xml"[^>]+href="([^"]+)"/i;
const CHANNEL_ID_JSON_RE = /"channelId":"(UC[\w-]{10,})"/;

async function fetchText(url: string): Promise<string> {
  const res = await fetchWithRetry(
    url,
    {
      headers: {
        "user-agent": USER_AGENT,
        accept: "application/atom+xml, application/xml, text/xml, text/html",
      },
      redirect: "follow",
    },
    { timeoutMs: 20_000 },
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

function first(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : value;
}

function asText(value: unknown): string | null {
  const item = first(value);
  if (typeof item === "string") return item;
  if (item && typeof item === "object") {
    const text = (item as Record<string, unknown>)["#text"];
    if (typeof text === "string") return text;
  }
  return null;
}

function mediaDescription(group: unknown): string | null {
  const resolved = first(group);
  if (!resolved || typeof resolved !== "object") return null;
  const record = resolved as Record<string, unknown>;
  return asText(record["media:description"]);
}

export async function resolveYouTubeFeedUrl(input: string): Promise<string> {
  const trimmed = input.trim();
  const direct = CHANNEL_ID_RE.exec(trimmed);
  if (direct?.[1]) {
    return `https://www.youtube.com/feeds/videos.xml?channel_id=${direct[1]}`;
  }

  const pageUrl = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://www.youtube.com/@${trimmed.replace(/^@/, "")}`;

  const html = await fetchText(pageUrl);

  const alternate = ALT_LINK_RE.exec(html);
  if (alternate?.[1]) {
    return alternate[1].replace(/&amp;/g, "&");
  }

  const fromJson = CHANNEL_ID_JSON_RE.exec(html);
  if (fromJson?.[1]) {
    return `https://www.youtube.com/feeds/videos.xml?channel_id=${fromJson[1]}`;
  }

  throw new Error(
    "could not resolve a YouTube channel from that URL or handle",
  );
}

export async function ingestYoutube(
  source: SourceConfig,
  limit: number,
): Promise<NormalizedItem[]> {
  const feedUrl = await resolveYouTubeFeedUrl(source.url);
  const xml = await fetchText(feedUrl);
  const feed = await parser.parseString(xml);
  const channelName = feed.title ?? source.name;

  const items: NormalizedItem[] = [];
  for (const entry of feed.items.slice(0, limit)) {
    const record = entry as unknown as Record<string, unknown>;
    const url = typeof record.link === "string" ? record.link : null;
    const title = typeof record.title === "string" ? record.title : null;
    if (!url || !title) continue;

    const descriptionHtml =
      mediaDescription(record.mediaGroup) ??
      (typeof record.content === "string" ? record.content : null) ??
      (typeof record.contentSnippet === "string"
        ? record.contentSnippet
        : null);
    const description = htmlToText(descriptionHtml);

    const iso = typeof record.isoDate === "string" ? record.isoDate : null;
    const published =
      iso ?? (typeof record.pubDate === "string" ? record.pubDate : null);
    const publishedAt = published ? new Date(published) : null;

    items.push({
      url,
      title: title.trim(),
      author: typeof record.creator === "string" ? record.creator : channelName,
      publishedAt:
        publishedAt && !Number.isNaN(publishedAt.getTime())
          ? publishedAt
          : null,
      summary: description.length > 0 ? description.slice(0, 600) : null,
      content: description.length > 0 ? description : null,
    });
  }

  return items;
}
