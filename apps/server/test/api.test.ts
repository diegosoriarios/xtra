import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, test } from "node:test";

process.env.XTRA_DB = join(
  mkdtempSync(join(tmpdir(), "xtra-api-")),
  "db.sqlite",
);

const { app, createApp } = await import("../src/app.js");
const { db, sqlite, items } = await import("@xtra/core");

async function addItem(title: string, url: string): Promise<number> {
  const result = db
    .insert(items)
    .values({ title, url, fetchedAt: new Date() })
    .run();
  return Number(result.lastInsertRowid);
}

async function postEvent(
  itemId: number,
  type: string,
  value = 0,
): Promise<Response> {
  return app.request("/api/events", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ itemId, type, value }),
  });
}

beforeEach(() => {
  sqlite.prepare("DELETE FROM events").run();
  sqlite.prepare("DELETE FROM profile").run();
  sqlite.prepare("DELETE FROM items").run();
  sqlite.prepare("DELETE FROM sources").run();
});

test("health responds ok", async () => {
  const res = await app.request("/api/health");
  assert.equal(res.status, 200);
  const body = (await res.json()) as { ok: boolean; authRequired: boolean };
  assert.equal(body.ok, true);
  assert.equal(body.authRequired, false);
});

test("a configured token protects the API but not health", async () => {
  const secured = createApp({ token: "secret" });

  const unauthorized = await secured.request("/api/feed");
  assert.equal(unauthorized.status, 401);

  const health = await secured.request("/api/health");
  assert.equal(health.status, 200);
  const healthBody = (await health.json()) as { authRequired: boolean };
  assert.equal(healthBody.authRequired, true);

  const authorized = await secured.request("/api/feed", {
    headers: { authorization: "Bearer secret" },
  });
  assert.equal(authorized.status, 200);

  const wrong = await secured.request("/api/feed", {
    headers: { authorization: "Bearer nope" },
  });
  assert.equal(wrong.status, 401);
});

test("feed returns items with feedback state", async () => {
  const id = await addItem("First", "https://example.com/first");
  const res = await app.request("/api/feed?limit=5");
  assert.equal(res.status, 200);

  const body = (await res.json()) as {
    rankedByProfile: boolean;
    items: Array<{ id: number; feedback: { liked: boolean } }>;
  };
  assert.equal(body.rankedByProfile, false);
  assert.equal(body.items.length, 1);
  assert.equal(body.items[0]?.id, id);
  assert.equal(body.items[0]?.feedback.liked, false);
});

test("saved and history reflect feedback; seen items leave the feed", async () => {
  const id = await addItem("Saved", "https://example.com/saved");

  assert.equal((await postEvent(id, "save")).status, 200);
  assert.equal((await postEvent(id, "open")).status, 200);
  assert.equal((await postEvent(id, "seen")).status, 200);

  const saved = (await (await app.request("/api/saved")).json()) as {
    items: Array<{ id: number }>;
  };
  assert.ok(saved.items.some((item) => item.id === id));

  const history = (await (await app.request("/api/history")).json()) as {
    items: Array<{ id: number }>;
  };
  assert.ok(history.items.some((item) => item.id === id));

  const hidden = (await (await app.request("/api/feed?limit=50")).json()) as {
    items: Array<{ id: number }>;
  };
  assert.ok(!hidden.items.some((item) => item.id === id));

  const shown = (await (
    await app.request("/api/feed?limit=50&includeSeen=1")
  ).json()) as { items: Array<{ id: number }> };
  assert.ok(shown.items.some((item) => item.id === id));
});

test("rejects unknown event types", async () => {
  const id = await addItem("Item", "https://example.com/item");
  const res = await postEvent(id, "nope");
  assert.equal(res.status, 400);
});

test("unknown api routes return JSON 404", async () => {
  const res = await app.request("/api/does-not-exist");
  assert.equal(res.status, 404);
  const body = (await res.json()) as { error: string };
  assert.equal(body.error, "not found");
});
