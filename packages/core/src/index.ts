export type {
  BlockRuleRow,
  BlockRuleType,
} from "./block/index.js";
export {
  addBlockRule,
  filterBlockedItemIds,
  isBlocked,
  listBlockRules,
  removeBlockRule,
} from "./block/index.js";
export type { SourceConfig, SourceKind } from "./config.js";
export { isSourceKind, loadAllSources, loadSources } from "./config.js";
export { db, dbPath, initDb, sqlite } from "./db/index.js";
export * from "./db/schema.js";
export type { DigestOptions, DigestResult } from "./digest/index.js";
export { generateDigest } from "./digest/index.js";
export type { DiscoveryOptions, DiscoveryResult } from "./discovery/index.js";
export { discoverItems } from "./discovery/index.js";
export { EMBED_DIM, embedText, embedTexts } from "./embed/index.js";
export type { EmbedSummary } from "./embed/store.js";
export { embedPendingItems } from "./embed/store.js";
export type {
  ExportData,
  ExportResult,
  ImportResult,
  PocketImportRow,
  ReadwiseExport,
  ReadwiseHighlight,
} from "./export/index.js";
export {
  exportSqlite,
  exportToJson,
  importAndEmbed,
  importBookmarksHtml,
  importFromJson,
  importInstapaperCsv,
  importOpml,
  importPocketCsv,
  importReadwiseJson,
} from "./export/index.js";
export { ingestAll } from "./ingest/index.js";
export type {
  IngestOptions,
  IngestSummary,
  NormalizedItem,
  SourceIngestResult,
} from "./ingest/types.js";
export type { LibraryItem } from "./library/index.js";
export {
  getSeenItemIds,
  listHistoryItems,
  listSavedItems,
} from "./library/index.js";
export type {
  EventType,
  ProfileSnapshot,
  RecordEventInput,
  RecordEventResult,
  CategoryEngagement,
  SourceAffinity,
  EventBreakdown,
  DetailedProfile,
} from "./profile/index.js";
export {
  decayFactor,
  EVENT_WEIGHTS,
  eventWeight,
  getProfile,
  getSourceAffinities,
  getTasteVector,
  isEventType,
  recomputeProfile,
  recordEvent,
  getDetailedProfile,
  resetProfile,
} from "./profile/index.js";
export type { OnboardingInput, OnboardingResult } from "./onboarding/index.js";
export {
  completeOnboarding,
  isOnboardingCompleted,
} from "./onboarding/index.js";
export type { Explanation, RankedItem, RankOptions } from "./rank/index.js";
export {
  averageVector,
  cosine,
  explainItem,
  freshnessScore,
  getVectorsByIds,
  rankByFreshness,
  rankByVector,
} from "./rank/index.js";
export type { SearchOptions, SearchResult } from "./search/index.js";
export { searchItems, searchItemsAdvanced } from "./search/index.js";
export type {
  ActiveSource,
  AddSourceInput,
  CatalogCategory,
  CatalogFeed,
  SourceRow,
  ValidateResult,
} from "./sources/repository.js";
export {
  addSource,
  getActiveSources,
  listSources,
  loadCatalog,
  removeSource,
  seedSourcesIfEmpty,
  setSourceActive,
  setSourceCategory,
  validateSource,
} from "./sources/repository.js";
