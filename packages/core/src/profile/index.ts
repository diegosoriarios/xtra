import { count, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { events, items, profile, sources } from "../db/schema.js";
import { bufferToVector, vectorToBuffer } from "../embed/store.js";

export const EVENT_WEIGHTS = {
  like: 2,
  save: 1.5,
  dislike: -2,
  read: 0.5,
  open: 0.3,
  dwell: 0.5,
  seen: 0,
} as const;

export type EventType = keyof typeof EVENT_WEIGHTS;

const EVENT_TYPES = new Set<string>(Object.keys(EVENT_WEIGHTS));

export function isEventType(value: string): value is EventType {
  return EVENT_TYPES.has(value);
}

const DAY_MS = 86_400_000;
const PROFILE_HALF_LIFE_DAYS = 30;

export function decayFactor(createdAt: Date, now = new Date()): number {
  const ageDays = Math.max(0, (now.getTime() - createdAt.getTime()) / DAY_MS);
  return 0.5 ** (ageDays / PROFILE_HALF_LIFE_DAYS);
}

export function eventWeight(type: string, value: number): number {
  switch (type) {
    case "like":
      return EVENT_WEIGHTS.like;
    case "save":
      return EVENT_WEIGHTS.save;
    case "dislike":
      return EVENT_WEIGHTS.dislike;
    case "read":
      return EVENT_WEIGHTS.read;
    case "open":
      return EVENT_WEIGHTS.open;
    case "dwell":
      return Math.min(Math.max(value, 0) / 60, 1) * EVENT_WEIGHTS.dwell;
    default:
      return 0;
  }
}

export interface ProfileSnapshot {
  vector: Float32Array | null;
  weights: Record<string, number>;
  eventCount: number;
  contributors: number;
  updatedAt: Date | null;
}

function normalize(vector: Float32Array): number {
  let norm = 0;
  for (let i = 0; i < vector.length; i++) norm += (vector[i] ?? 0) ** 2;
  norm = Math.sqrt(norm);
  if (norm === 0) return 0;
  for (let i = 0; i < vector.length; i++) vector[i] = (vector[i] ?? 0) / norm;
  return norm;
}

export function recomputeProfile(now = new Date()): ProfileSnapshot {
  const rows = db
    .select({
      type: events.type,
      value: events.value,
      createdAt: events.createdAt,
      embedding: items.embedding,
    })
    .from(events)
    .innerJoin(items, eq(events.itemId, items.id))
    .all();

  let dim = 0;
  let contributors = 0;
  const contributions: Array<{ vector: Float32Array; weight: number }> = [];

  for (const row of rows) {
    if (!row.embedding) continue;
    const weight =
      eventWeight(row.type, row.value) * decayFactor(row.createdAt, now);
    if (weight === 0) continue;
    const vector = bufferToVector(row.embedding);
    dim = vector.length;
    contributions.push({ vector, weight });
    contributors += 1;
  }

  const vector = dim > 0 ? new Float32Array(dim) : null;
  if (vector) {
    for (const { vector: itemVector, weight } of contributions) {
      for (let i = 0; i < dim; i++) {
        vector[i] = (vector[i] ?? 0) + (itemVector[i] ?? 0) * weight;
      }
    }
    if (normalize(vector) === 0) {
      vector.fill(0);
    }
  }

  const eventCount =
    db.select({ value: count() }).from(events).all()[0]?.value ?? 0;
  const updatedAt = new Date();
  const weightsJson = JSON.stringify(EVENT_WEIGHTS);
  const hasSignal = vector?.some((value) => value !== 0) ?? false;
  const blob = hasSignal && vector ? vectorToBuffer(vector) : null;

  db.insert(profile)
    .values({
      id: 1,
      vector: blob,
      weights: weightsJson,
      contributors,
      updatedAt,
    })
    .onConflictDoUpdate({
      target: profile.id,
      set: { vector: blob, weights: weightsJson, contributors, updatedAt },
    })
    .run();

  return {
    vector: hasSignal ? vector : null,
    weights: EVENT_WEIGHTS,
    eventCount,
    contributors,
    updatedAt,
  };
}

export function getProfile(): ProfileSnapshot {
  const row = db.select().from(profile).where(eq(profile.id, 1)).all()[0];
  const eventCount =
    db.select({ value: count() }).from(events).all()[0]?.value ?? 0;

  if (!row) {
    return {
      vector: null,
      weights: EVENT_WEIGHTS,
      eventCount,
      contributors: 0,
      updatedAt: null,
    };
  }

  return {
    vector: row.vector ? bufferToVector(row.vector) : null,
    weights: row.weights
      ? (JSON.parse(row.weights) as Record<string, number>)
      : EVENT_WEIGHTS,
    eventCount,
    contributors: row.contributors,
    updatedAt: row.updatedAt,
  };
}

export function getTasteVector(): Float32Array | null {
  return getProfile().vector;
}

export function getSourceAffinities(now = new Date()): Map<number, number> {
  const rows = db
    .select({
      sourceId: items.sourceId,
      type: events.type,
      value: events.value,
      createdAt: events.createdAt,
    })
    .from(events)
    .innerJoin(items, eq(events.itemId, items.id))
    .all();

  const raw = new Map<number, number>();
  for (const row of rows) {
    if (row.sourceId === null) continue;
    const weight =
      eventWeight(row.type, row.value) * decayFactor(row.createdAt, now);
    if (weight === 0) continue;
    raw.set(row.sourceId, (raw.get(row.sourceId) ?? 0) + weight);
  }

  const affinities = new Map<number, number>();
  for (const [sourceId, value] of raw) {
    affinities.set(sourceId, value / (1 + Math.abs(value)));
  }
  return affinities;
}

export interface RecordEventInput {
  itemId: number;
  type: string;
  value?: number;
}

export interface RecordEventResult {
  ok: true;
  createdAt: Date;
  profile: {
    hasVector: boolean;
    dims: number;
    eventCount: number;
    contributors: number;
  };
}

export function recordEvent(input: RecordEventInput): RecordEventResult {
  if (!Number.isInteger(input.itemId)) {
    throw new Error("itemId must be an integer");
  }
  if (!isEventType(input.type)) {
    throw new Error(`unknown event type: ${input.type}`);
  }

  const itemExists = db
    .select({ id: items.id })
    .from(items)
    .where(eq(items.id, input.itemId))
    .all()[0];
  if (!itemExists) throw new Error(`item ${input.itemId} not found`);

  const createdAt = new Date();
  db.insert(events)
    .values({
      itemId: input.itemId,
      type: input.type,
      value: input.value ?? 0,
      createdAt,
    })
    .run();

  const snapshot = recomputeProfile();

  return {
    ok: true,
    createdAt,
    profile: {
      hasVector: snapshot.vector !== null,
      dims: snapshot.vector?.length ?? 0,
      eventCount: snapshot.eventCount,
      contributors: snapshot.contributors,
    },
  };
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

export function getDetailedProfile(): DetailedProfile {
  const snapshot = getProfile();

  // Category engagement
  const categoryRows = db
    .select({
      category: sources.category,
      type: events.type,
      value: events.value,
      createdAt: events.createdAt,
      itemId: items.id,
    })
    .from(events)
    .innerJoin(items, eq(events.itemId, items.id))
    .leftJoin(sources, eq(items.sourceId, sources.id))
    .all();

  const categoryMap = new Map<string, { score: number; items: Set<number> }>();
  for (const row of categoryRows) {
    const category = row.category ?? "Uncategorized";
    const weight = eventWeight(row.type, row.value) * decayFactor(row.createdAt);
    if (weight === 0) continue;
    const existing = categoryMap.get(category) ?? { score: 0, items: new Set() };
    existing.score += weight;
    existing.items.add(row.itemId);
    categoryMap.set(category, existing);
  }

  const categoryEngagement: CategoryEngagement[] = [];
  for (const [category, data] of categoryMap) {
    categoryEngagement.push({
      category,
      score: data.score,
      itemCount: data.items.size,
    });
  }
  categoryEngagement.sort((a, b) => b.score - a.score);

  // Source affinities with names
  const sourceAffinityMap = getSourceAffinities();
  const sourceRows = db
    .select({
      id: sources.id,
      name: sources.name,
    })
    .from(sources)
    .all();

  const sourceNameMap = new Map(sourceRows.map((s) => [s.id, s.name]));
  const eventCountBySource = new Map<number, number>();

  const sourceEventRows = db
    .select({
      sourceId: items.sourceId,
    })
    .from(events)
    .innerJoin(items, eq(events.itemId, items.id))
    .where(eq(items.sourceId, items.sourceId))
    .all();

  for (const row of sourceEventRows) {
    if (row.sourceId) {
      eventCountBySource.set(
        row.sourceId,
        (eventCountBySource.get(row.sourceId) ?? 0) + 1,
      );
    }
  }

  const sourceAffinities: SourceAffinity[] = [];
  for (const [sourceId, affinity] of sourceAffinityMap) {
    sourceAffinities.push({
      sourceId,
      sourceName: sourceNameMap.get(sourceId) ?? "Unknown",
      affinity,
      eventCount: eventCountBySource.get(sourceId) ?? 0,
    });
  }
  sourceAffinities.sort((a, b) => b.affinity - a.affinity);

  // Event breakdown by type
  const eventBreakdownMap = new Map<string, { count: number; weight: number }>();
  for (const row of categoryRows) {
    const type = row.type;
    const weight = eventWeight(row.type, row.value);
    const existing = eventBreakdownMap.get(type) ?? { count: 0, weight: 0 };
    existing.count += 1;
    existing.weight += weight;
    eventBreakdownMap.set(type, existing);
  }

  const eventBreakdown: EventBreakdown[] = [];
  for (const [type, data] of eventBreakdownMap) {
    eventBreakdown.push({
      type,
      count: data.count,
      weight: data.weight,
    });
  }
  eventBreakdown.sort((a, b) => b.count - a.count);

  return {
    hasVector: snapshot.vector !== null,
    dims: snapshot.vector?.length ?? 0,
    eventCount: snapshot.eventCount,
    contributors: snapshot.contributors,
    updatedAt: snapshot.updatedAt?.toISOString() ?? null,
    categoryEngagement,
    sourceAffinities,
    eventBreakdown,
  };
}

export function resetProfile(): { success: boolean } {
  db.delete(events).run();
  db.delete(profile).run();
  return { success: true };
}
