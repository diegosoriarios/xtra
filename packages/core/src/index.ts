export * from "./db/schema.js";
export { db, sqlite, dbPath, initDb } from "./db/index.js";
export { isSourceKind, loadAllSources, loadSources } from "./config.js";
export type { SourceConfig, SourceKind } from "./config.js";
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
export type {
  ActiveSource,
  AddSourceInput,
  CatalogCategory,
  CatalogFeed,
  SourceRow,
  ValidateResult,
} from "./sources/repository.js";
export { ingestAll } from "./ingest/index.js";
export type {
  IngestOptions,
  IngestSummary,
  NormalizedItem,
  SourceIngestResult,
} from "./ingest/types.js";
export { embedText, embedTexts, EMBED_DIM } from "./embed/index.js";
export { embedPendingItems } from "./embed/store.js";
export type { EmbedSummary } from "./embed/store.js";
export {
  averageVector,
  cosine,
  explainItem,
  freshnessScore,
  getVectorsByIds,
  rankByFreshness,
  rankByVector,
} from "./rank/index.js";
export type { Explanation, RankOptions, RankedItem } from "./rank/index.js";
export { generateDigest } from "./digest/index.js";
export type { DigestOptions, DigestResult } from "./digest/index.js";
export {
  EVENT_WEIGHTS,
  eventWeight,
  getProfile,
  getTasteVector,
  isEventType,
  recomputeProfile,
  recordEvent,
} from "./profile/index.js";
export type {
  EventType,
  ProfileSnapshot,
  RecordEventInput,
  RecordEventResult,
} from "./profile/index.js";
