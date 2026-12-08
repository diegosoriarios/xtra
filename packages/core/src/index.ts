export type { SourceConfig, SourceKind } from "./config.js";
export { isSourceKind, loadAllSources, loadSources } from "./config.js";
export { db, dbPath, initDb, sqlite } from "./db/index.js";
export * from "./db/schema.js";
export type { DigestOptions, DigestResult } from "./digest/index.js";
export { generateDigest } from "./digest/index.js";
export { EMBED_DIM, embedText, embedTexts } from "./embed/index.js";
export type { EmbedSummary } from "./embed/store.js";
export { embedPendingItems } from "./embed/store.js";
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
} from "./profile/index.js";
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
  validateSource,
} from "./sources/repository.js";
