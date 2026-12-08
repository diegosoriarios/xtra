import assert from "node:assert/strict";
import { test } from "node:test";

const { ingestFeed } = await import("../src/ingest/feed.js");
const { ingestHackerNews } = await import("../src/ingest/hackernews.js");
const { ingestMarkdownIndex } = await import("../src/ingest/markdown.js");
const { resolveYouTubeFeedUrl } = await import("../src/ingest/youtube.js");
const { htmlToText } = await import("../src/ingest/extract.js");
const { fetchWithRetry } = await import("../src/ingest/http.js");

type Handler = (url: string) => Promise<Response>;

function mockFetch(handler: Handler): () => void {
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) =>
    handler(String(input))) as typeof fetch;
  return () => {
    globalThis.fetch = original;
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function source(type: "rss" | "markdown-index" | "hackernews", url: string) {
  return { type, name: "Test", url, active: true } as const;
}

test("htmlToText strips markup and collapses whitespace", () => {
  assert.equal(htmlToText("<p>Hello   <b>world</b></p>"), "Hello world");
  assert.equal(htmlToText(null), "");
});

test("ingestFeed normalizes RSS entries", async () => {
  const xml = `<?xml version="1.0"?>
    <rss version="2.0"><channel><title>Blog</title>
      <item>
        <title>Hello &amp; World</title>
        <link>https://example.com/post</link>
        <description>&lt;p&gt;Body text&lt;/p&gt;</description>
        <pubDate>Mon, 08 Dec 2026 10:00:00 GMT</pubDate>
      </item>
    </channel></rss>`;

  const restore = mockFetch(async () => new Response(xml, { status: 200 }));
  try {
    const items = await ingestFeed(
      source("rss", "https://example.com/feed"),
      10,
    );
    assert.equal(items.length, 1);
    assert.equal(items[0]?.title, "Hello & World");
    assert.equal(items[0]?.url, "https://example.com/post");
    assert.equal(items[0]?.summary, "Body text");
    assert.equal(
      items[0]?.publishedAt?.toISOString(),
      "2026-12-08T10:00:00.000Z",
    );
  } finally {
    restore();
  }
});

test("ingestMarkdownIndex parses the blog index format", async () => {
  const markdown = [
    "# Blog",
    "- [Post One](https://example.com/blog/one) (Dec, 12/08/2026): First post",
    "- [Not a blog](https://example.com/about) (Dec, 12/07/2026): skipped",
  ].join("\n");

  const restore = mockFetch(
    async () => new Response(markdown, { status: 200 }),
  );
  try {
    const items = await ingestMarkdownIndex(
      source("markdown-index", "https://example.com/blog.md"),
      10,
    );
    assert.equal(items.length, 1);
    assert.equal(items[0]?.title, "Post One");
    assert.equal(items[0]?.url, "https://example.com/blog/one");
    assert.equal(
      items[0]?.publishedAt?.toISOString(),
      "2026-12-08T00:00:00.000Z",
    );
  } finally {
    restore();
  }
});

test("ingestHackerNews loads stories and skips missing items", async () => {
  const restore = mockFetch(async (url) => {
    if (url.endsWith("topstories.json")) return jsonResponse([1, 2]);
    if (url.endsWith("item/1.json")) {
      return jsonResponse({
        id: 1,
        title: "HN One",
        url: "https://hn.example/a",
        by: "pg",
        time: 1765000000,
      });
    }
    return jsonResponse(null);
  });
  try {
    const items = await ingestHackerNews(
      source("hackernews", "https://hacker-news.firebaseio.com/v0"),
      2,
    );
    assert.equal(items.length, 1);
    assert.equal(items[0]?.title, "HN One");
    assert.equal(items[0]?.url, "https://hn.example/a");
    assert.equal(items[0]?.author, "pg");
  } finally {
    restore();
  }
});

test("resolveYouTubeFeedUrl accepts a channel_id feed URL", async () => {
  const url =
    "https://www.youtube.com/feeds/videos.xml?channel_id=UCabcdefghijk";
  assert.equal(await resolveYouTubeFeedUrl(url), url);
});

test("fetchWithRetry retries 5xx responses", async () => {
  let calls = 0;
  const restore = mockFetch(async () => {
    calls += 1;
    return calls === 1
      ? new Response("err", { status: 500 })
      : new Response("ok", { status: 200 });
  });
  try {
    const res = await fetchWithRetry(
      "https://example.com/x",
      {},
      { backoffMs: 0, retries: 2 },
    );
    assert.equal(res.status, 200);
    assert.equal(calls, 2);
  } finally {
    restore();
  }
});

test("fetchWithRetry does not retry 4xx responses", async () => {
  let calls = 0;
  const restore = mockFetch(async () => {
    calls += 1;
    return new Response("missing", { status: 404 });
  });
  try {
    const res = await fetchWithRetry(
      "https://example.com/x",
      {},
      { backoffMs: 0, retries: 2 },
    );
    assert.equal(res.status, 404);
    assert.equal(calls, 1);
  } finally {
    restore();
  }
});
