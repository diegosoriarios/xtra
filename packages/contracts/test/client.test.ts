import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ApiError,
  createClient,
  type FetchLike,
  normalizeBaseUrl,
} from "../src/index.js";

interface Call {
  url: string;
  init?: RequestInit;
}

function makeFetch(handler: (url: string, init?: RequestInit) => Response): {
  fetch: FetchLike;
  calls: Call[];
} {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (url, init) => {
    calls.push({ url, init });
    return handler(url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function header(init: RequestInit | undefined, name: string): string | null {
  return new Headers(init?.headers).get(name);
}

test("normalizeBaseUrl trims whitespace and trailing slashes", () => {
  assert.equal(normalizeBaseUrl("  http://host:3001// "), "http://host:3001");
  assert.equal(normalizeBaseUrl(""), "");
});

test("getFeed builds the query and adds the bearer token", async () => {
  const { fetch, calls } = makeFetch(() =>
    json({ rankedByProfile: false, items: [] }),
  );
  const client = createClient({
    baseUrl: "http://host:3001/",
    token: "secret",
    fetch,
  });

  const feed = await client.getFeed({ limit: 5, exclude: [1, 2] });
  assert.deepEqual(feed, { rankedByProfile: false, items: [] });
  assert.equal(
    calls[0]?.url,
    "http://host:3001/api/feed?limit=5&exclude=1%2C2",
  );
  assert.equal(header(calls[0]?.init, "authorization"), "Bearer secret");
});

test("getFeed maps includeSeen to a query flag", async () => {
  const { fetch, calls } = makeFetch(() =>
    json({ rankedByProfile: false, items: [] }),
  );
  const client = createClient({ baseUrl: "http://host:3001", fetch });
  await client.getFeed({ includeSeen: true });
  assert.equal(
    calls[0]?.url,
    "http://host:3001/api/feed?limit=50&includeSeen=1",
  );
  assert.equal(header(calls[0]?.init, "authorization"), null);
});

test("postEvent sends JSON and returns the result", async () => {
  const { fetch, calls } = makeFetch(() =>
    json({
      ok: true,
      createdAt: "2026-01-01T00:00:00.000Z",
      profile: { hasVector: true, dims: 384, eventCount: 1, contributors: 1 },
    }),
  );
  const client = createClient({ baseUrl: "", token: "t", fetch });

  const result = await client.postEvent({ itemId: 7, type: "like" });
  assert.equal(result.ok, true);
  assert.equal(calls[0]?.url, "/api/events");
  assert.equal(calls[0]?.init?.method, "POST");
  assert.equal(header(calls[0]?.init, "content-type"), "application/json");
  assert.equal(
    calls[0]?.init?.body,
    JSON.stringify({ itemId: 7, type: "like" }),
  );
});

test("request throws ApiError with the server message", async () => {
  const { fetch } = makeFetch(() => json({ error: "unauthorized" }, 401));
  const client = createClient({ baseUrl: "http://host", fetch });

  await assert.rejects(
    () => client.getFeed(),
    (error: unknown) =>
      error instanceof ApiError &&
      error.status === 401 &&
      error.message === "unauthorized",
  );
});

test("validateSource returns ok=false results instead of throwing", async () => {
  const { fetch } = makeFetch(() =>
    json({ ok: false, error: "no items" }, 400),
  );
  const client = createClient({ baseUrl: "http://host", fetch });

  const result = await client.validateSource("https://bad.example", "rss");
  assert.deepEqual(result, { ok: false, error: "no items" });
});

test("getDigestHtml returns raw text", async () => {
  const { fetch, calls } = makeFetch(
    () => new Response("<html>digest</html>", { status: 200 }),
  );
  const client = createClient({ baseUrl: "http://host", token: "t", fetch });

  const html = await client.getDigestHtml(5);
  assert.equal(html, "<html>digest</html>");
  assert.equal(calls[0]?.url, "http://host/api/digest?limit=5");
});

test("removeSource issues a DELETE request", async () => {
  const { fetch, calls } = makeFetch(() => json({ ok: true }));
  const client = createClient({ baseUrl: "http://host", token: "t", fetch });

  await client.removeSource(3);
  assert.equal(calls[0]?.url, "http://host/api/sources/3");
  assert.equal(calls[0]?.init?.method, "DELETE");
});
