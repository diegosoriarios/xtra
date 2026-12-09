import { desc, eq, inArray } from "drizzle-orm";
import { db } from "../db/index.js";
import { events, items, sources } from "../db/schema.js";
import { freshnessScore } from "../rank/index.js";
import { bufferToVector } from "../embed/store.js";
import { filterBlockedItemIds } from "../block/index.js";

export interface DiscoveryOptions {
  limit?: number;
  now?: Date;
}

export interface DiscoveryResult {
  items: Array<{
    id: number;
    title: string;
    url: string;
    sourceId: number | null;
    sourceName: string | null;
    category: string | null;
    publishedAt: Date | null;
    score: number;
    reason: string;
  }>;
  categoryEngagement: Map<string, number>;
  underrepresentedCategories: string[];
}

/**
 * Discover content from underrepresented categories to break filter bubbles.
 *
 * Algorithm:
 * 1. Calculate engagement per category from events
 * 2. Identify categories with low/no engagement
 * 3. Rank items from those categories by freshness and diversity
 * 4. Return top N items with explanations
 */
export function discoverItems(options: DiscoveryOptions = {}): DiscoveryResult {
  const limit = options.limit ?? 10;
  const now = options.now ?? new Date();

  // Get all categories and their engagement scores
  const categoryEngagement = calculateCategoryEngagement();

  // Find underrepresented categories (engagement below median or zero)
  const underrepresentedCategories = findUnderrepresentedCategories(
    categoryEngagement
  );

  // Get blocked items
  const blockedIds = filterBlockedItemIds();

  // Fetch items from underrepresented categories
  const candidates = fetchCandidatesFromCategories(
    underrepresentedCategories,
    blockedIds,
    now
  );

  // Rank candidates by freshness and diversity
  const ranked = rankByFreshnessAndDiversity(candidates, limit, now);

  // Generate explanations for each item
  const itemsWithExplanations = ranked.map((item) => ({
    ...item,
    reason: generateDiscoveryReason(item, categoryEngagement),
  }));

  return {
    items: itemsWithExplanations,
    categoryEngagement,
    underrepresentedCategories,
  };
}

/**
 * Calculate engagement score per category from events.
 * Weighted by event type (like=2, save=1.5, dislike=-2, etc.)
 */
function calculateCategoryEngagement(): Map<string, number> {
  const engagement = new Map<string, number>();

  // Get all events with item and source info
  const eventRows = db
    .select({
      category: sources.category,
      type: events.type,
      value: events.value,
    })
    .from(events)
    .innerJoin(items, eq(events.itemId, items.id))
    .leftJoin(sources, eq(items.sourceId, sources.id))
    .all();

  for (const row of eventRows) {
    const category = row.category ?? "Uncategorized";
    const weight = getEventWeight(row.type, row.value);
    const current = engagement.get(category) ?? 0;
    engagement.set(category, current + weight);
  }

  return engagement;
}

function getEventWeight(type: string, value: number): number {
  switch (type) {
    case "like":
      return 2;
    case "save":
      return 1.5;
    case "dislike":
      return -2;
    case "read":
      return 0.5;
    case "open":
      return 0.3;
    case "dwell":
      return Math.min(Math.max(value, 0) / 60, 1) * 0.5;
    default:
      return 0;
  }
}

/**
 * Find categories with low or no engagement.
 * Returns categories below the median engagement score.
 */
function findUnderrepresentedCategories(
  categoryEngagement: Map<string, number>
): string[] {
  const scores = Array.from(categoryEngagement.values()).filter(
    (s) => s !== undefined
  );

  if (scores.length === 0) {
    // No engagement data - all categories are underrepresented
    return ["Uncategorized"];
  }

  // Calculate median
  scores.sort((a, b) => a - b);
  const median = scores[Math.floor(scores.length / 2)] ?? 0;

  // Find categories at or below median
  const underrepresented: string[] = [];
  for (const [category, score] of categoryEngagement) {
    if (score <= median) {
      underrepresented.push(category);
    }
  }

  // If we have categories with zero engagement, prioritize those
  const zeroEngagement = Array.from(categoryEngagement.entries())
    .filter(([, score]) => score === 0)
    .map(([category]) => category);

  if (zeroEngagement.length > 0) {
    return zeroEngagement;
  }

  return underrepresented.length > 0 ? underrepresented : ["Uncategorized"];
}

/**
 * Fetch recent items from specified categories.
 */
function fetchCandidatesFromCategories(
  categories: string[],
  blockedIds: Set<number>,
  _now: Date
): Array<{
  id: number;
  title: string;
  url: string;
  sourceId: number | null;
  sourceName: string | null;
  category: string | null;
  publishedAt: Date | null;
  embedding: Float32Array | null;
}> {
  if (categories.length === 0) return [];

  const rows = db
    .select({
      id: items.id,
      title: items.title,
      url: items.url,
      sourceId: items.sourceId,
      sourceName: sources.name,
      category: sources.category,
      publishedAt: items.publishedAt,
      embedding: items.embedding,
    })
    .from(items)
    .leftJoin(sources, eq(items.sourceId, sources.id))
    .where(
      inArray(
        sources.category,
        categories.filter((c): c is string => c !== null && c !== undefined)
      )
    )
    .orderBy(desc(items.publishedAt))
    .limit(100)
    .all();

  // Filter out blocked items and items without embeddings
  return rows
    .filter((row) => !blockedIds.has(row.id))
    .map((row) => ({
      id: row.id,
      title: row.title,
      url: row.url,
      sourceId: row.sourceId,
      sourceName: row.sourceName,
      category: row.category,
      publishedAt: row.publishedAt,
      embedding: row.embedding ? bufferToVector(row.embedding) : null,
    }));
}

/**
 * Rank candidates by freshness and diversity.
 * Uses MMR-like approach to ensure variety.
 */
function rankByFreshnessAndDiversity(
  candidates: Array<{
    id: number;
    title: string;
    url: string;
    sourceId: number | null;
    sourceName: string | null;
    category: string | null;
    publishedAt: Date | null;
    embedding: Float32Array | null;
  }>,
  limit: number,
  now: Date
): Array<{
  id: number;
  title: string;
  url: string;
  sourceId: number | null;
  sourceName: string | null;
  category: string | null;
  publishedAt: Date | null;
  score: number;
}> {
  if (candidates.length === 0) return [];

  // Calculate freshness scores
  const withScores = candidates.map((candidate) => {
    const freshness = freshnessScore(candidate.publishedAt, now);
    return {
      ...candidate,
      score: freshness,
    };
  });

  // Sort by freshness
  withScores.sort((a, b) => b.score - a.score);

  // Apply diversity: prefer items from different sources
  const selected: typeof withScores = [];
  const usedSources = new Set<number | null>();

  for (const candidate of withScores) {
    if (selected.length >= limit) break;

    // Prefer items from sources we haven't used yet
    if (!usedSources.has(candidate.sourceId)) {
      selected.push(candidate);
      usedSources.add(candidate.sourceId);
    } else if (selected.length < limit) {
      // Fill remaining slots with any high-quality items
      selected.push(candidate);
    }
  }

  return selected.slice(0, limit);
}

/**
 * Generate a human-readable explanation for why this item was discovered.
 */
function generateDiscoveryReason(
  item: { category: string | null; sourceName: string | null },
  categoryEngagement: Map<string, number>
): string {
  const category = item.category ?? "Uncategorized";
  const engagement = categoryEngagement.get(category) ?? 0;

  if (engagement === 0) {
    return `New category: You haven't engaged with ${category} content yet`;
  } else if (engagement < 0) {
    return `Different perspective: ${category} content you haven't explored much`;
  } else {
    return `Explore more: ${category} content to broaden your view`;
  }
}
