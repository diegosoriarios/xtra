export type EventType =
  | "like"
  | "dislike"
  | "save"
  | "open"
  | "seen"
  | "read"
  | "dwell";

export type SourceType =
  | "rss"
  | "arxiv"
  | "hackernews"
  | "markdown-index"
  | "youtube";

export interface Health {
  ok: boolean;
  name?: string;
  version?: string;
  authRequired?: boolean;
}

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

export interface SimilarLiked {
  id: number;
  title: string;
  similarity: number;
}

export interface Explanation {
  itemId: number;
  rankedByProfile: boolean;
  profileSimilarity: number | null;
  similarLiked: SimilarLiked[];
}

export interface ItemDetail {
  id: number;
  url: string;
  title: string;
  sourceId: number | null;
  author: string | null;
  publishedAt: string | null;
  summary: string | null;
  content: string | null;
  fetchedAt: string;
}

export interface ProfileSnapshot {
  hasVector: boolean;
  dims: number;
  weights: Record<string, number>;
  eventCount: number;
  contributors: number;
  updatedAt: string | null;
}

export interface RecordEventInput {
  itemId: number;
  type: EventType;
  value?: number;
}

export interface RecordEventResult {
  ok: true;
  createdAt: string;
  profile: {
    hasVector: boolean;
    dims: number;
    eventCount: number;
    contributors: number;
  };
}

export interface LibraryItem {
  id: number;
  title: string;
  url: string;
  sourceId: number | null;
  sourceName: string | null;
  publishedAt: string | null;
  at: string;
}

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

export interface AddSourceInput {
  name: string;
  type: SourceType;
  url: string;
}

export interface SourceIngestResult {
  source: string;
  type: string;
  fetched: number;
  inserted: number;
  skipped: number;
  errors: string[];
  itemErrors: string[];
}

export interface IngestSummary {
  fetched: number;
  inserted: number;
  skipped: number;
  errorCount: number;
  itemErrorCount: number;
  results: SourceIngestResult[];
}

export interface EmbedSummary {
  pending: number;
  embedded: number;
  dimensions: number;
}
