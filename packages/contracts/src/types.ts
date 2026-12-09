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

export type ImportFormat =
  | "json"
  | "opml"
  | "pocket"
  | "instapaper"
  | "readwise"
  | "bookmarks";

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
  sourceCategory: string | null;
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
  // Enhanced explanation fields
  category: string | null;
  sourceName: string | null;
  sourceAffinity: number | null;
  freshnessScore: number | null;
  freshnessAgeDays: number | null;
  explorationReason: string | null;
}

export interface DiscoveryItem {
  id: number;
  title: string;
  url: string;
  sourceId: number | null;
  sourceName: string | null;
  category: string | null;
  publishedAt: string | null;
  score: number;
  reason: string;
  feedback: Feedback;
}

export interface Discovery {
  items: DiscoveryItem[];
  categoryEngagement: Record<string, number>;
  underrepresentedCategories: string[];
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
  contentHtml: string | null;
  fetchedAt: string;
}

export interface ReaderContent {
  id: number;
  url: string;
  title: string;
  author: string | null;
  contentHtml: string | null;
}

export interface ProfileSnapshot {
  hasVector: boolean;
  dims: number;
  weights: Record<string, number>;
  eventCount: number;
  contributors: number;
  updatedAt: string | null;
}

export interface CategoryEngagement {
  category: string;
  score: number;
  itemCount: number;
}

export interface SourceAffinity {
  sourceId: number;
  sourceName: string;
  affinity: number;
  eventCount: number;
}

export interface EventBreakdown {
  type: string;
  count: number;
  weight: number;
}

export interface DetailedProfile {
  hasVector: boolean;
  dims: number;
  eventCount: number;
  contributors: number;
  updatedAt: string | null;
  categoryEngagement: CategoryEngagement[];
  sourceAffinities: SourceAffinity[];
  eventBreakdown: EventBreakdown[];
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
  category: string | null;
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

export interface ExportResult {
  path: string;
  sourceCount: number;
  itemCount: number;
  eventCount: number;
}

export interface ImportResult {
  sourcesInserted: number;
  itemsInserted: number;
  eventsInserted: number;
  skipped: number;
  embedded?: number;
}

export interface SearchResult {
  id: number;
  url: string;
  title: string;
  sourceName: string | null;
  publishedAt: string | null;
  summary: string | null;
  rank: number;
}

export type BlockRuleType = "keyword" | "source" | "author";

export interface BlockRule {
  id: number;
  type: BlockRuleType;
  pattern: string;
  createdAt: string;
}

export interface AddBlockRuleInput {
  type: BlockRuleType;
  pattern: string;
}

export interface OnboardingStatus {
  completed: boolean;
}

export interface OnboardingInput {
  selectedCategories: string[];
}

export interface OnboardingResult {
  sourcesAdded: number;
  profileSeeded: boolean;
  onboardingCompleted: boolean;
}
