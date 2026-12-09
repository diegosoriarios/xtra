import { desc, eq, inArray, isNotNull } from "drizzle-orm";
import { filterBlockedItemIds } from "../block/index.js";
import { db } from "../db/index.js";
import { events, items, sources } from "../db/schema.js";
import { bufferToVector } from "../embed/store.js";
import { getSourceAffinities, getTasteVector } from "../profile/index.js";

export interface RankedItem {
  id: number;
  title: string;
  url: string;
  sourceId: number | null;
  publishedAt: Date | null;
  score: number;
  exploration?: boolean;
}

export interface RankOptions {
  limit?: number;
  exclude?: Set<number>;
  alpha?: number;
  beta?: number;
  gamma?: number;
  mmrLambda?: number;
  exploreFraction?: number;
  now?: Date;
}

interface Candidate {
  id: number;
  title: string;
  url: string;
  sourceId: number | null;
  publishedAt: Date | null;
  vector: Float32Array;
  relevance: number;
  norm: number;
  exploration?: boolean;
}

const DAY_MS = 86_400_000;
const HALF_LIFE_DAYS = 7;

export function freshnessScore(date: Date | null, now = new Date()): number {
  if (!date) return 0;
  const ageDays = Math.max(0, (now.getTime() - date.getTime()) / DAY_MS);
  return 0.5 ** (ageDays / HALF_LIFE_DAYS);
}

export function cosine(a: Float32Array, b: Float32Array): number {
  const n = Math.min(a.length, b.length);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < n; i++) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    dot += av * bv;
    na += av * av;
    nb += bv * bv;
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export function averageVector(vectors: Float32Array[]): Float32Array | null {
  const first = vectors[0];
  if (!first) return null;

  const dim = first.length;
  const out = new Float32Array(dim);
  for (const vector of vectors) {
    for (let i = 0; i < dim; i++) {
      out[i] = (out[i] ?? 0) + (vector[i] ?? 0) / vectors.length;
    }
  }

  let norm = 0;
  for (let i = 0; i < dim; i++) norm += (out[i] ?? 0) ** 2;
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < dim; i++) out[i] = (out[i] ?? 0) / norm;

  return out;
}

export function getVectorsByIds(ids: number[]): Map<number, Float32Array> {
  const result = new Map<number, Float32Array>();
  if (ids.length === 0) return result;

  const rows = db
    .select({ id: items.id, embedding: items.embedding })
    .from(items)
    .where(inArray(items.id, ids))
    .all();

  for (const row of rows) {
    if (row.embedding) result.set(row.id, bufferToVector(row.embedding));
  }
  return result;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function daySeed(now: Date): number {
  return Number(now.toISOString().slice(0, 10).replace(/-/g, ""));
}

export function rankByVector(
  taste: Float32Array,
  options: RankOptions = {},
): RankedItem[] {
  const limit = options.limit ?? 20;
  const exclude = options.exclude ?? new Set<number>();
  const blockedIds = filterBlockedItemIds();
  for (const id of blockedIds) exclude.add(id);
  const alpha = options.alpha ?? 1;
  const beta = options.beta ?? 0.2;
  const gamma = options.gamma ?? 0.15;
  const mmrLambda = options.mmrLambda ?? 0.7;
  const exploreFraction = options.exploreFraction ?? 0.1;
  const now = options.now ?? new Date();

  const rows = db
    .select({
      id: items.id,
      title: items.title,
      url: items.url,
      sourceId: items.sourceId,
      publishedAt: items.publishedAt,
      fetchedAt: items.fetchedAt,
      embedding: items.embedding,
    })
    .from(items)
    .where(isNotNull(items.embedding))
    .all();

  const affinities = getSourceAffinities(now);

  const candidates: Candidate[] = [];
  for (const row of rows) {
    if (exclude.has(row.id) || !row.embedding) continue;
    const vector = bufferToVector(row.embedding);
    const similarity = cosine(taste, vector);
    const freshness = freshnessScore(row.publishedAt ?? row.fetchedAt, now);
    const sourcePrior = row.sourceId ? (affinities.get(row.sourceId) ?? 0) : 0;
    candidates.push({
      id: row.id,
      title: row.title,
      url: row.url,
      sourceId: row.sourceId,
      publishedAt: row.publishedAt,
      vector,
      relevance: alpha * similarity + beta * freshness + gamma * sourcePrior,
      norm: 0,
    });
  }

  if (candidates.length === 0) return [];

  candidates.sort((a, b) => b.relevance - a.relevance);
  const pool = candidates.slice(0, Math.max(limit * 10, 100));

  const relevanceValues = pool.map((candidate) => candidate.relevance);
  const minRelevance = Math.min(...relevanceValues);
  const maxRelevance = Math.max(...relevanceValues);
  const range = maxRelevance - minRelevance || 1;
  for (const candidate of pool) {
    candidate.norm = (candidate.relevance - minRelevance) / range;
  }

  const exploreCount =
    pool.length > limit
      ? Math.min(Math.round(limit * exploreFraction), limit - 1)
      : 0;
  const diverseCount = limit - exploreCount;

  const selected: Candidate[] = [];
  const remaining = [...pool];

  while (selected.length < diverseCount && remaining.length > 0) {
    let bestIndex = -1;
    let bestValue = -Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i];
      if (!candidate) continue;
      let maxSimilarity = 0;
      for (const chosen of selected) {
        maxSimilarity = Math.max(
          maxSimilarity,
          cosine(candidate.vector, chosen.vector),
        );
      }
      const mmr =
        mmrLambda * candidate.norm -
        (1 - mmrLambda) * Math.max(0, maxSimilarity);
      if (mmr > bestValue) {
        bestValue = mmr;
        bestIndex = i;
      }
    }

    if (bestIndex < 0) break;
    const [picked] = remaining.splice(bestIndex, 1);
    if (picked) selected.push(picked);
  }

  const finalList = [...selected];

  if (exploreCount > 0 && remaining.length > 0) {
    const rng = mulberry32(daySeed(now));
    const shuffled = [...remaining];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const a = shuffled[i];
      const b = shuffled[j];
      if (a && b) {
        shuffled[i] = b;
        shuffled[j] = a;
      }
    }
    for (let i = 0; i < exploreCount && i < shuffled.length; i++) {
      const candidate = shuffled[i];
      if (candidate) finalList.push({ ...candidate, exploration: true });
    }
  }

  return finalList.slice(0, limit).map((candidate) => ({
    id: candidate.id,
    title: candidate.title,
    url: candidate.url,
    sourceId: candidate.sourceId,
    publishedAt: candidate.publishedAt,
    score: candidate.relevance,
    exploration: candidate.exploration,
  }));
}

export function rankByFreshness(
  limit = 20,
  exclude: Set<number> = new Set(),
): RankedItem[] {
  const blockedIds = filterBlockedItemIds();
  for (const id of blockedIds) exclude.add(id);
  const rows = db
    .select({
      id: items.id,
      title: items.title,
      url: items.url,
      sourceId: items.sourceId,
      publishedAt: items.publishedAt,
    })
    .from(items)
    .orderBy(desc(items.publishedAt), desc(items.fetchedAt))
    .limit(limit + exclude.size)
    .all();

  return rows
    .filter((row) => !exclude.has(row.id))
    .slice(0, limit)
    .map((row) => ({ ...row, score: 0 }));
}

export interface Explanation {
  itemId: number;
  rankedByProfile: boolean;
  profileSimilarity: number | null;
  similarLiked: Array<{ id: number; title: string; similarity: number }>;
  // Enhanced explanation fields
  category: string | null;
  sourceName: string | null;
  sourceAffinity: number | null;
  freshnessScore: number | null;
  freshnessAgeDays: number | null;
  explorationReason: string | null;
}

export function explainItem(itemId: number): Explanation | null {
  const target = db
    .select({
      embedding: items.embedding,
      sourceId: items.sourceId,
      publishedAt: items.publishedAt,
      fetchedAt: items.fetchedAt,
    })
    .from(items)
    .where(eq(items.id, itemId))
    .all()[0];
  if (!target) return null;

  const targetVector = target.embedding
    ? bufferToVector(target.embedding)
    : null;

  const profileVector = getTasteVector();
  const profileSimilarity =
    targetVector && profileVector ? cosine(profileVector, targetVector) : null;

  // Get source info
  const sourceInfo = target.sourceId
    ? db
        .select({ name: sources.name, category: sources.category })
        .from(sources)
        .where(eq(sources.id, target.sourceId))
        .all()[0]
    : null;

  const sourceName = sourceInfo?.name ?? null;
  const category = sourceInfo?.category ?? null;

  // Calculate source affinity
  const affinities = getSourceAffinities();
  const sourceAffinity = target.sourceId
    ? (affinities.get(target.sourceId) ?? null)
    : null;

  // Calculate freshness
  const freshnessDate = target.publishedAt ?? target.fetchedAt;
  const now = new Date();
  const freshnessScoreValue = freshnessDate
    ? freshnessScore(freshnessDate, now)
    : null;
  const freshnessAgeDays = freshnessDate
    ? Math.max(0, (now.getTime() - freshnessDate.getTime()) / DAY_MS)
    : null;

  // Check if this is an exploration item
  const explorationReason = determineExplorationReason(
    profileSimilarity,
    sourceAffinity,
    category
  );

  const similarLiked: Array<{
    id: number;
    title: string;
    similarity: number;
  }> = [];

  if (targetVector) {
    const likedIds = db
      .selectDistinct({ itemId: events.itemId })
      .from(events)
      .where(inArray(events.type, ["like", "save"]))
      .all()
      .map((row) => row.itemId)
      .filter((id) => id !== itemId);

    if (likedIds.length > 0) {
      const vectors = getVectorsByIds(likedIds);
      const scored = [...vectors.entries()]
        .map(([id, vector]) => ({
          id,
          similarity: cosine(targetVector, vector),
        }))
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, 3);

      const titles = new Map(
        db
          .select({ id: items.id, title: items.title })
          .from(items)
          .where(
            inArray(
              items.id,
              scored.map((row) => row.id),
            ),
          )
          .all()
          .map((row) => [row.id, row.title]),
      );

      for (const row of scored) {
        similarLiked.push({
          id: row.id,
          title: titles.get(row.id) ?? "Untitled",
          similarity: row.similarity,
        });
      }
    }
  }

  return {
    itemId,
    rankedByProfile: profileVector !== null,
    profileSimilarity,
    similarLiked,
    // Enhanced fields
    category,
    sourceName,
    sourceAffinity,
    freshnessScore: freshnessScoreValue,
    freshnessAgeDays,
    explorationReason,
  };
}

/**
 * Determine why an item might be considered "exploration" content.
 */
function determineExplorationReason(
  profileSimilarity: number | null,
  sourceAffinity: number | null,
  category: string | null
): string | null {
  // Low profile similarity suggests exploration
  if (profileSimilarity !== null && profileSimilarity < 0.3) {
    return "This content is quite different from your usual interests";
  }

  // Neutral or negative source affinity
  if (sourceAffinity !== null && sourceAffinity < 0) {
    return "You haven't engaged much with this source before";
  }

  // Unknown category
  if (category && !category) {
    return "This is from a category you haven't explored yet";
  }

  return null;
}
