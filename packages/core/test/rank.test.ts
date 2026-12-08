import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, test } from "node:test";

process.env.XTRA_DB = join(
  mkdtempSync(join(tmpdir(), "xtra-rank-")),
  "db.sqlite",
);

const { db, sqlite } = await import("../src/db/index.js");
const { items, sources } = await import("../src/db/schema.js");
const { averageVector, cosine, freshnessScore, rankByFreshness, rankByVector } =
  await import("../src/rank/index.js");

const DAY_MS = 86_400_000;

function vector(...values: number[]): Float32Array {
  return Float32Array.from(values);
}

function toBuffer(value: Float32Array): Buffer {
  return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
}

function addSource(name = "Test"): number {
  const result = db
    .insert(sources)
    .values({
      type: "rss",
      name,
      url: `https://example.com/${name}`,
      active: true,
    })
    .run();
  return Number(result.lastInsertRowid);
}

function addItem(
  sourceId: number,
  title: string,
  embedding: Float32Array | null,
  fetchedAt = new Date(),
): number {
  const result = db
    .insert(items)
    .values({
      url: `https://example.com/${title}`,
      title,
      sourceId,
      fetchedAt,
      embedding: embedding ? toBuffer(embedding) : null,
    })
    .run();
  return Number(result.lastInsertRowid);
}

beforeEach(() => {
  sqlite.prepare("DELETE FROM events").run();
  sqlite.prepare("DELETE FROM items").run();
  sqlite.prepare("DELETE FROM sources").run();
});

test("cosine handles orthogonal, parallel, and zero vectors", () => {
  assert.equal(cosine(vector(1, 0), vector(1, 0)), 1);
  assert.equal(cosine(vector(1, 0), vector(0, 1)), 0);
  assert.equal(cosine(vector(0, 0), vector(1, 0)), 0);
});

test("freshness halves every 7 days", () => {
  const now = new Date("2026-01-15T00:00:00Z");
  assert.equal(freshnessScore(null, now), 0);
  assert.equal(freshnessScore(now, now), 1);
  assert.ok(
    Math.abs(freshnessScore(new Date(now.getTime() - 7 * DAY_MS), now) - 0.5) <
      1e-9,
  );
  assert.ok(
    Math.abs(
      freshnessScore(new Date(now.getTime() - 14 * DAY_MS), now) - 0.25,
    ) < 1e-9,
  );
});

test("averageVector returns a normalized mean", () => {
  const result = averageVector([vector(1, 0), vector(0, 1)]);
  assert.ok(result);
  assert.ok(
    Math.abs(((result as Float32Array)[0] as number) - Math.SQRT1_2) < 1e-6,
  );
  assert.ok(
    Math.abs(((result as Float32Array)[1] as number) - Math.SQRT1_2) < 1e-6,
  );
  assert.equal(averageVector([]), null);
});

test("rankByVector excludes ids and respects the limit", () => {
  const sourceId = addSource();
  const match = addItem(sourceId, "match", vector(1, 0));
  addItem(sourceId, "orthogonal", vector(0, 1));
  addItem(sourceId, "opposite", vector(-1, 0));

  const ranked = rankByVector(vector(1, 0), { limit: 2 });
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0]?.id, match);

  const excluded = rankByVector(vector(1, 0), {
    limit: 2,
    exclude: new Set([match]),
  });
  assert.equal(excluded.length, 2);
  assert.ok(!excluded.some((item) => item.id === match));
});

test("rankByFreshness excludes ids and respects the limit", () => {
  const sourceId = addSource();
  const first = addItem(sourceId, "first", null, new Date());
  addItem(sourceId, "second", null, new Date(Date.now() - 1000));

  const ranked = rankByFreshness(5, new Set([first]));
  assert.equal(ranked.length, 1);
  assert.ok(!ranked.some((item) => item.id === first));
});
