import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import { fetchWithRetry } from "./http.js";

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Xtra/0.1 (+local; personal feed)";

type ReadabilityDocument = ConstructorParameters<typeof Readability>[0];

export function htmlToText(html: string | null | undefined): string {
  if (!html) return "";
  const { document } = parseHTML(`<html><body>${html}</body></html>`);
  return (document.body?.textContent ?? "").replace(/\s+/g, " ").trim();
}

export async function fetchArticle(
  url: string,
  timeoutMs = 8000,
): Promise<{ content: string; contentHtml?: string; title?: string } | null> {
  if (!/^https?:\/\//i.test(url)) return null;
  try {
    const res = await fetchWithRetry(
      url,
      {
        headers: {
          "user-agent": USER_AGENT,
          accept: "text/html,application/xhtml+xml",
        },
        redirect: "follow",
      },
      { timeoutMs, retries: 1 },
    );
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("html")) return null;

    const html = await res.text();
    const { document } = parseHTML(html);
    const reader = new Readability(document as unknown as ReadabilityDocument);
    const article = reader.parse();
    if (!article?.textContent) return null;

    return {
      content: article.textContent.replace(/\s+/g, " ").trim(),
      contentHtml: article.content ?? undefined,
      title: article.title ?? undefined,
    };
  } catch {
    return null;
  }
}
