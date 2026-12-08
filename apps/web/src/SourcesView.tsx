import { type FormEvent, useCallback, useEffect, useState } from "react";
import {
  addSource,
  type CatalogCategory,
  type CatalogFeed,
  getCatalog,
  getSources,
  removeSource,
  type SourceRow,
  type SourceType,
  setSourceActive,
} from "./api.ts";

const TYPE_LABELS: Record<SourceType, string> = {
  rss: "RSS",
  arxiv: "arXiv",
  hackernews: "Hacker News",
  "markdown-index": "Markdown index",
  youtube: "YouTube",
};

const TYPE_OPTIONS: SourceType[] = [
  "rss",
  "arxiv",
  "youtube",
  "markdown-index",
  "hackernews",
];

function TypeBadge({ type }: { type: SourceType }) {
  return <span className={`type-badge type-${type}`}>{TYPE_LABELS[type]}</span>;
}

export function SourcesView() {
  const [sources, setSources] = useState<SourceRow[]>([]);
  const [catalog, setCatalog] = useState<CatalogCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [form, setForm] = useState<{
    name: string;
    type: SourceType;
    url: string;
  }>({ name: "", type: "rss", url: "" });

  const load = useCallback(async () => {
    try {
      const [sourceList, categoryList] = await Promise.all([
        getSources(),
        getCatalog(),
      ]);
      setSources(sourceList);
      setCatalog(categoryList);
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

  const toggle = useCallback(
    async (source: SourceRow) => {
      setBusy(`toggle:${source.id}`);
      try {
        await setSourceActive(source.id, !source.active);
        await load();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(null);
      }
    },
    [load],
  );

  const handleRemove = useCallback(
    async (source: SourceRow) => {
      if (
        !window.confirm(
          `Remove "${source.name}"? Its items stay in the feed but are detached from the source.`,
        )
      ) {
        return;
      }
      setBusy(`remove:${source.id}`);
      try {
        await removeSource(source.id);
        await load();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(null);
      }
    },
    [load],
  );

  const submit = useCallback(
    async (event: FormEvent) => {
      event.preventDefault();
      setBusy("add");
      setError(null);
      setNotice(null);
      try {
        const source = await addSource(form);
        setNotice(
          `Added "${source.name}". Hit Refresh on the Feed to pull it.`,
        );
        setForm({ name: "", type: "rss", url: "" });
        await load();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(null);
      }
    },
    [form, load],
  );

  const addFromCatalog = useCallback(
    async (feed: CatalogFeed) => {
      setBusy(`catalog:${feed.url}`);
      setError(null);
      setNotice(null);
      try {
        await addSource({ name: feed.name, type: feed.type, url: feed.url });
        setNotice(`Added "${feed.name}".`);
        await load();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(null);
      }
    },
    [load],
  );

  return (
    <section>
      <div className="section-head">
        <h2>Your sources</h2>
        <span className="muted">{sources.length} feeds</span>
      </div>

      {loading && <p className="muted">Loading…</p>}
      {error && <p className="error">{error}</p>}
      {notice && <p className="notice">{notice}</p>}

      <ul className="source-list">
        {sources.map((source) => (
          <li
            key={source.id}
            className={source.active ? "source-row" : "source-row off"}
          >
            <div className="source-main">
              <div className="source-title">
                <span className="source-name">{source.name}</span>
                <TypeBadge type={source.type} />
                {!source.active && <span className="off-tag">disabled</span>}
              </div>
              <span className="source-url">{source.url}</span>
              <span className="muted small">{source.itemCount} items</span>
            </div>
            <div className="source-actions">
              <button
                type="button"
                role="switch"
                aria-checked={source.active}
                aria-label={`Toggle ${source.name}`}
                className={`switch ${source.active ? "on" : ""}`}
                onClick={() => void toggle(source)}
                disabled={busy === `toggle:${source.id}`}
              >
                <span className="knob" />
              </button>
              <button
                type="button"
                className="remove"
                onClick={() => void handleRemove(source)}
                disabled={busy === `remove:${source.id}`}
              >
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div className="section-head">
        <h2>Add a feed</h2>
      </div>
      <form className="add-form" onSubmit={submit}>
        <input
          type="text"
          placeholder="Name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          required
        />
        <select
          value={form.type}
          onChange={(e) =>
            setForm({ ...form, type: e.target.value as SourceType })
          }
        >
          {TYPE_OPTIONS.map((type) => (
            <option key={type} value={type}>
              {TYPE_LABELS[type]}
            </option>
          ))}
        </select>
        <input
          type="url"
          placeholder="https://example.com/feed.xml"
          value={form.url}
          onChange={(e) => setForm({ ...form, url: e.target.value })}
          required
        />
        <button type="submit" disabled={busy === "add"}>
          {busy === "add" ? "Validating…" : "Add feed"}
        </button>
      </form>
      {form.type === "youtube" && (
        <p className="form-hint muted small">
          Paste a channel URL, @handle, or channel_id — the feed is resolved
          automatically.
        </p>
      )}

      <div className="section-head">
        <h2>Discover</h2>
        <span className="muted">verified feeds</span>
      </div>

      {catalog.map((category) => (
        <div key={category.name} className="catalog-cat">
          <h3>{category.name}</h3>
          <div className="catalog-feeds">
            {category.feeds.map((feed) => {
              const adding = busy === `catalog:${feed.url}`;
              return (
                <div key={feed.url} className="catalog-feed">
                  <div className="catalog-feed-head">
                    <span className="feed-name">{feed.name}</span>
                    <TypeBadge type={feed.type} />
                  </div>
                  {feed.note && <p className="muted small">{feed.note}</p>}
                  <button
                    type="button"
                    className={feed.added ? "added" : ""}
                    disabled={feed.added || adding}
                    onClick={() => void addFromCatalog(feed)}
                  >
                    {feed.added ? "Added" : adding ? "Adding…" : "Add"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
