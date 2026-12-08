import { useCallback, useEffect, useState } from "react";
import { getHistory, getSaved, type LibraryItem } from "./api.ts";

function formatDate(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function LibraryList({
  items,
  empty,
  atLabel,
}: {
  items: LibraryItem[];
  empty: string;
  atLabel: string;
}) {
  if (items.length === 0) return <p className="muted">{empty}</p>;

  return (
    <ul className="feed">
      {items.map((item) => (
        <li key={item.id} className="card">
          <div className="card-head">
            <a href={item.url} target="_blank" rel="noreferrer">
              {item.title}
            </a>
          </div>
          <div className="meta">
            {item.sourceName && <span>{item.sourceName}</span>}
            {item.publishedAt && <span>{formatDate(item.publishedAt)}</span>}
            <span>
              {atLabel} {formatDate(item.at)}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function LibraryView() {
  const [saved, setSaved] = useState<LibraryItem[]>([]);
  const [history, setHistory] = useState<LibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [savedItems, historyItems] = await Promise.all([
        getSaved(),
        getHistory(),
      ]);
      setSaved(savedItems);
      setHistory(historyItems);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section>
      {loading && <p className="muted">Loading…</p>}
      {error && <p className="error">{error}</p>}

      <div className="section-head">
        <h2>Saved</h2>
        <span className="muted">{saved.length}</span>
      </div>
      <LibraryList
        items={saved}
        empty="Nothing saved yet — hit Save on an item in the feed."
        atLabel="saved"
      />

      <div className="section-head">
        <h2>Recently opened</h2>
        <span className="muted">{history.length}</span>
      </div>
      <LibraryList
        items={history}
        empty="Nothing opened yet."
        atLabel="opened"
      />
    </section>
  );
}
