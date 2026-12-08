import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { getTasteVector } from "../profile/index.js";
import {
  type RankedItem,
  rankByFreshness,
  rankByVector,
} from "../rank/index.js";

export interface DigestOptions {
  limit?: number;
  now?: Date;
}

export interface DigestResult {
  path: string;
  count: number;
  rankedByProfile: boolean;
}

function escapeHtml(value: string): string {
  const map: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return value.replace(/[&<>"']/g, (char) => map[char] ?? char);
}

function renderRows(items: RankedItem[]): string {
  return items
    .map((item, index) => {
      const badge = item.exploration
        ? '<span class="badge explore">explore</span>'
        : "";
      const score =
        item.score > 0
          ? `<span class="score">${item.score.toFixed(2)}</span>`
          : "";
      return `      <li>
        <span class="index">${index + 1}</span>
        <a href="${escapeHtml(item.url)}">${escapeHtml(item.title)}</a>
        ${score}${badge}
      </li>`;
    })
    .join("\n");
}

export function generateDigest(options: DigestOptions = {}): DigestResult {
  const limit = options.limit ?? 20;
  const now = options.now ?? new Date();
  const taste = getTasteVector();
  const ranked = taste
    ? rankByVector(taste, { limit, now })
    : rankByFreshness(limit);

  const date = now.toISOString().slice(0, 10);
  const dir = resolve(import.meta.dirname, "../../../../data");
  mkdirSync(dir, { recursive: true });
  const path = resolve(dir, `digest-${date}.html`);

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Xtra digest — ${date}</title>
  <style>
    :root { color-scheme: dark; }
    body { margin: 0; background: #0b0c0f; color: #e8e8ea;
      font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; }
    main { max-width: 720px; margin: 0 auto; padding: 2.5rem 1.25rem 4rem; }
    h1 { font-size: 1.6rem; margin: 0 0 0.25rem; letter-spacing: -0.02em; }
    .sub { color: #8a8f98; margin: 0 0 2rem; font-size: 0.9rem; }
    ol { list-style: none; padding: 0; margin: 0;
      display: flex; flex-direction: column; gap: 0.75rem; }
    li { background: #16181d; border: 1px solid #262a33; border-radius: 10px;
      padding: 0.9rem 1.1rem; display: flex; align-items: baseline; gap: 0.6rem; }
    .index { color: #8a8f98; font-variant-numeric: tabular-nums;
      font-size: 0.8rem; min-width: 1.5rem; }
    a { color: #e8e8ea; text-decoration: none; font-weight: 600; line-height: 1.35; }
    a:hover { color: #6ea8fe; }
    .score { margin-left: auto; color: #8a8f98; font-size: 0.75rem;
      font-variant-numeric: tabular-nums; }
    .badge { font-size: 0.65rem; text-transform: uppercase; letter-spacing: 0.06em;
      padding: 0.1rem 0.4rem; border-radius: 4px; }
    .explore { color: #fbbf24; border: 1px solid #fbbf24; }
  </style>
</head>
<body>
  <main>
    <h1>Xtra digest</h1>
    <p class="sub">${date} · ${ranked.length} items · ${
      taste ? "ranked by your taste profile" : "newest items"
    }</p>
    <ol>
${renderRows(ranked)}
    </ol>
  </main>
</body>
</html>
`;

  writeFileSync(path, html, "utf8");

  return { path, count: ranked.length, rankedByProfile: taste !== null };
}
