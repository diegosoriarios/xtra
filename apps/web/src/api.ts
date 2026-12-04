export interface Feedback {
  liked: boolean;
  disliked: boolean;
  saved: boolean;
}

export interface FeedItem {
  id: number;
  title: string;
  url: string;
  score: number;
  publishedAt: string | null;
  exploration: boolean;
  sourceName: string | null;
  feedback: Feedback;
}

export interface Feed {
  rankedByProfile: boolean;
  items: FeedItem[];
}

export interface Explanation {
  itemId: number;
  rankedByProfile: boolean;
  profileSimilarity: number | null;
  similarLiked: Array<{ id: number; title: string; similarity: number }>;
}

export type EventType = "like" | "dislike" | "save" | "open" | "read" | "dwell";

export type SourceType =
  | "rss"
  | "arxiv"
  | "hackernews"
  | "markdown-index"
  | "youtube";

export interface SourceRow {
  id: number;
  name: string;
  type: SourceType;
  url: string;
  active: boolean;
  itemCount: number;
}

export interface CatalogFeed {
  name: string;
  type: SourceType;
  url: string;
  note?: string;
  added: boolean;
}

export interface CatalogCategory {
  name: string;
  feeds: CatalogFeed[];
}

export interface ValidateResult {
  ok: boolean;
  sampleTitle?: string;
  error?: string;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text.length > 0 ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const message =
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : `${res.status} ${res.statusText}`;
    throw new Error(message);
  }
  return data as T;
}

export async function getFeed(limit = 50): Promise<Feed> {
  return request<Feed>(`/api/feed?limit=${limit}`);
}

export async function postEvent(
  itemId: number,
  type: EventType,
  value = 0,
): Promise<void> {
  await request("/api/events", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ itemId, type, value }),
  });
}

export async function getExplanation(itemId: number): Promise<Explanation> {
  const data = await request<{ explanation: Explanation }>(
    `/api/items/${itemId}/explain`,
  );
  return data.explanation;
}

export async function refreshSources(): Promise<{
  fetched: number;
  inserted: number;
  embedded: number;
}> {
  const fetched = await request<{ inserted: number; fetched: number }>(
    "/api/fetch",
    { method: "POST" },
  );
  const embedded = await request<{ embedded: number }>("/api/embed", {
    method: "POST",
  });
  return {
    fetched: fetched.fetched,
    inserted: fetched.inserted,
    embedded: embedded.embedded,
  };
}

export async function getSources(): Promise<SourceRow[]> {
  const data = await request<{ sources: SourceRow[] }>("/api/sources");
  return data.sources;
}

export async function getCatalog(): Promise<CatalogCategory[]> {
  const data = await request<{ categories: CatalogCategory[] }>(
    "/api/sources/catalog",
  );
  return data.categories;
}

export async function addSource(input: {
  name: string;
  type: SourceType;
  url: string;
}): Promise<SourceRow> {
  const data = await request<{ source: SourceRow }>("/api/sources", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  return data.source;
}

export async function setSourceActive(
  id: number,
  active: boolean,
): Promise<SourceRow> {
  const data = await request<{ source: SourceRow }>(`/api/sources/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ active }),
  });
  return data.source;
}

export async function removeSource(id: number): Promise<void> {
  await request(`/api/sources/${id}`, { method: "DELETE" });
}

export async function validateSource(
  url: string,
  type: SourceType,
): Promise<ValidateResult> {
  try {
    return await request<ValidateResult>("/api/sources/validate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url, type }),
    });
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
