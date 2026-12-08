import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, test } from "node:test";

process.env.XTRA_DB = join(
  mkdtempSync(join(tmpdir(), "xtra-profile-")),
  "db.sqlite",
);

const { db, sqlite } = await import("../src/db/index.js");
const { events, items, sources } = await import("../src/db/schema.js");
const {
  decayFactor,
  eventWeight,
  getProfile,
  getSourceAffinities,
  recomputeProfile,
  recordEvent,
} = await import("../src/profile/index.js");

const DAY_MS = 86_400_000;

function vector(...values: number[]): Float32Array {
  return Float32Array.from(values);
}

function toBuffer(value: Float32Array): Buffer {
  return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
}

function setupItems(): { sourceId: number; first: number; second: number } {
  const source = db
    .insert(sources)
    .values({
      type: "rss",
      name: "Test",
      url: "https://example.com/feed",
      active: true,
    })
    .run();
  const sourceId = Number(source.lastInsertRowid);

  const first = db
    .insert(items)
    .values({
      url: "https://example.com/first",
      title: "First",
      sourceId,
      fetchedAt: new Date(),
      embedding: toBuffer(vector(1, 0)),
    })
    .run();
  const second = db
    .insert(items)
    .values({
      url: "https://example.com/second",
      title: "Second",
      sourceId,
      fetchedAt: new Date(),
      embedding: toBuffer(vector(0, 1)),
    })
    .run();

  return {
    sourceId,
    first: Number(first.lastInsertRowid),
    second: Number(second.lastInsertRowid),
  };
}

beforeEach(() => {
  sqlite.prepare("DELETE FROM events").run();
  sqlite.prepare("DELETE FROM profile").run();
  sqlite.prepare("DELETE FROM items").run();
  sqlite.prepare("DELETE FROM sources").run();
});

test("eventWeight maps event types and caps dwell", () => {
  assert.equal(eventWeight("like", 0), 2);
  assert.equal(eventWeight("dislike", 0), -2);
  assert.equal(eventWeight("save", 0), 1.5);
  assert.equal(eventWeight("seen", 0), 0);
  assert.equal(eventWeight("dwell", 30), 0.25);
  assert.equal(eventWeight("dwell", 600), 0.5);
  assert.equal(eventWeight("unknown", 0), 0);
});

test("decayFactor halves every 30 days", () => {
  const now = new Date("2026-01-15T00:00:00Z");
  assert.equal(decayFactor(now, now), 1);
  assert.ok(
    Math.abs(decayFactor(new Date(now.getTime() - 30 * DAY_MS), now) - 0.5) <
      1e-9,
  );
  assert.ok(
    Math.abs(decayFactor(new Date(now.getTime() - 60 * DAY_MS), now) - 0.25) <
      1e-9,
  );
});

test("feedback builds a profile, contributors, and source affinity", () => {
  const { sourceId, first } = setupItems();

  const result = recordEvent({ itemId: first, type: "like" });
  assert.equal(result.profile.contributors, 1);
  assert.equal(result.profile.hasVector, true);
  assert.equal(result.profile.dims, 2);

  const profile = getProfile();
  assert.equal(profile.contributors, 1);
  assert.ok(profile.vector);
  assert.ok((profile.vector?.[0] ?? 0) > 0.9);

  const affinity = getSourceAffinities().get(sourceId);
  assert.ok(affinity !== undefined);
  assert.ok((affinity ?? 0) > 0.6);
});

test("old feedback is decayed relative to recent feedback", () => {
  const { sourceId, first, second } = setupItems();
  recordEvent({ itemId: first, type: "like" });

  db.insert(events)
    .values({
      itemId: second,
      type: "like",
      value: 0,
      createdAt: new Date(Date.now() - 60 * DAY_MS),
    })
    .run();

  const now = new Date();
  const snapshot = recomputeProfile(now);
  assert.equal(snapshot.contributors, 2);
  assert.ok(snapshot.vector);
  assert.ok((snapshot.vector?.[0] ?? 0) > (snapshot.vector?.[1] ?? 0));

  const affinity = getSourceAffinities(now).get(sourceId) ?? 0;
  assert.ok(affinity > 0.6 && affinity < 0.75);
});
