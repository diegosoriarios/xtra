import { useCallback, useState } from "react";
import type { SearchResult } from "./api.ts";
import { search } from "./api.ts";
import { ReaderModal } from "./ReaderModal.tsx";

function formatDate(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function SearchView() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const [readerItemId, setReaderItemId] = useState<number | null>(null);

  const handleSearch = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!query.trim()) return;
      setLoading(true);
      setError(null);
      setSearched(true);
      try {
        const searchResults = await search(query);
        setResults(searchResults);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    },
    [query],
  );

  const closeReader = useCallback(() => {
    setReaderItemId(null);
  }, []);

  return (
    <section>
      <div className="section-head">
        <h2>Search</h2>
        <span className="muted">
          {searched ? `${results.length} results` : "full-text search"}
        </span>
      </div>

      <form className="search-form" onSubmit={handleSearch}>
        <input
          type="text"
          placeholder="Search articles..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit" disabled={loading || !query.trim()}>
          {loading ? "Searching…" : "Search"}
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      {searched && !loading && results.length === 0 && (
        <p className="muted">No results found.</p>
      )}

      <ul className="feed">
        {results.map((item) => (
          <li key={item.id} className="card">
            <div className="card-head">
              <button
                type="button"
                className="card-title-btn"
                onClick={() => setReaderItemId(item.id)}
              >
                {item.title}
              </button>
            </div>

            <div className="meta">
              {item.sourceName && <span>{item.sourceName}</span>}
              {item.publishedAt && <span>{formatDate(item.publishedAt)}</span>}
            </div>

            {item.summary && (
              <p className="search-summary">{item.summary.slice(0, 200)}</p>
            )}

            <div className="actions">
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="action-link"
              >
                Open
              </a>
            </div>
          </li>
        ))}
      </ul>

      {readerItemId !== null && (
        <ReaderModal
          itemId={readerItemId}
          url={results.find((r) => r.id === readerItemId)?.url ?? ""}
          onClose={closeReader}
          onTrackOpen={() => {}}
        />
      )}
    </section>
  );
}
