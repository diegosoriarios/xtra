import { getActiveSources, seedSourcesIfEmpty } from "../sources/repository.js";
import { fetchArticle } from "./extract.js";
import { ingestFeed } from "./feed.js";
import { ingestHackerNews } from "./hackernews.js";
import { ingestMarkdownIndex } from "./markdown.js";
import { existingUrls, insertItems } from "./store.js";
import type {
  IngestOptions,
  IngestSummary,
  NormalizedItem,
  SourceIngestResult,
} from "./types.js";
import { ingestYoutube } from "./youtube.js";

async function extractBodies(
  list: NormalizedItem[],
  budget: number,
): Promise<string[]> {
  const failures: string[] = [];
  let remaining = budget;
  for (const item of list) {
    if (remaining <= 0) break;
    if (item.content && item.content.length > 400) continue;
    const article = await fetchArticle(item.url);
    remaining -= 1;
    if (!article?.content) {
      failures.push(`extract failed: ${item.url}`);
      continue;
    }
    item.content = article.content;
    item.contentHtml = article.contentHtml ?? null;
    if (!item.summary) item.summary = article.content.slice(0, 600);
  }
  return failures;
}

export async function ingestAll(
  options: IngestOptions = {},
): Promise<IngestSummary> {
  const perSourceLimit = options.perSourceLimit ?? 30;
  const hnCount = options.hnCount ?? 40;
  const extractContent = options.extractContent ?? true;
  const maxExtract = options.maxExtract ?? 15;

  seedSourcesIfEmpty();
  const configs = getActiveSources();
  const results: SourceIngestResult[] = [];

  for (const cfg of configs) {
    try {
      let normalized: NormalizedItem[];
      if (cfg.type === "hackernews") {
        normalized = await ingestHackerNews(cfg, hnCount);
      } else if (cfg.type === "markdown-index") {
        normalized = await ingestMarkdownIndex(cfg, perSourceLimit);
      } else if (cfg.type === "youtube") {
        normalized = await ingestYoutube(cfg, perSourceLimit);
      } else {
        normalized = await ingestFeed(cfg, perSourceLimit);
      }

      const known = existingUrls(normalized.map((item) => item.url));
      normalized = normalized.filter((item) => !known.has(item.url));

      const itemErrors = extractContent
        ? await extractBodies(normalized, maxExtract)
        : [];

      const { inserted, skipped } = insertItems(cfg.id, normalized);
      results.push({
        source: cfg.name,
        type: cfg.type,
        fetched: normalized.length,
        inserted,
        skipped,
        errors: [],
        itemErrors: itemErrors.slice(0, 10),
      });
    } catch (error) {
      results.push({
        source: cfg.name,
        type: cfg.type,
        fetched: 0,
        inserted: 0,
        skipped: 0,
        errors: [error instanceof Error ? error.message : String(error)],
        itemErrors: [],
      });
    }
  }

  return {
    fetched: results.reduce((sum, r) => sum + r.fetched, 0),
    inserted: results.reduce((sum, r) => sum + r.inserted, 0),
    skipped: results.reduce((sum, r) => sum + r.skipped, 0),
    errorCount: results.filter((r) => r.errors.length > 0).length,
    itemErrorCount: results.reduce((sum, r) => sum + r.itemErrors.length, 0),
    results,
  };
}
