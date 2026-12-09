import { useCallback, useEffect, useRef, useState } from "react";
import {
  type EventType,
  type Explanation,
  type FeedItem,
  getExplanation,
  getFeed,
  postEvent,
  refreshSources,
} from "./api.ts";
import { ReaderModal } from "./ReaderModal.tsx";

function formatDate(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function FeedView() {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [rankedByProfile, setRankedByProfile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [exhausted, setExhausted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [openExplanation, setOpenExplanation] = useState<number | null>(null);
  const [explanations, setExplanations] = useState<
    Record<number, Explanation | null>
  >({});
  const [readerItemId, setReaderItemId] = useState<number | null>(null);
  const openedRef = useRef<{ id: number; at: number } | null>(null);

  const load = useCallback(async () => {
    try {
      const feed = await getFeed();
      setItems(feed.items);
      setRankedByProfile(feed.rankedByProfile);
      setExhausted(feed.items.length === 0);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    setLoadingMore(true);
    try {
      const feed = await getFeed(
        50,
        items.map((item) => item.id),
      );
      setItems((prev) => {
        const known = new Set(prev.map((item) => item.id));
        return [...prev, ...feed.items.filter((item) => !known.has(item.id))];
      });
      if (feed.items.length === 0) setExhausted(true);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoadingMore(false);
    }
  }, [items]);

  useEffect(() => {
    void load();
  }, [load]);

  const sendEvent = useCallback(
    async (itemId: number, type: EventType) => {
      setBusy(`${type}:${itemId}`);
      try {
        await postEvent(itemId, type);
        await load();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(null);
      }
    },
    [load],
  );

  const toggleExplanation = useCallback(
    async (itemId: number) => {
      if (openExplanation === itemId) {
        setOpenExplanation(null);
        return;
      }
      setOpenExplanation(itemId);
      if (explanations[itemId] !== undefined) return;
      try {
        const explanation = await getExplanation(itemId);
        setExplanations((prev) => ({ ...prev, [itemId]: explanation }));
      } catch {
        setExplanations((prev) => ({ ...prev, [itemId]: null }));
      }
    },
    [openExplanation, explanations],
  );

  const refresh = useCallback(async () => {
    setBusy("refresh");
    try {
      const result = await refreshSources();
      await load();
      setError(
        result.inserted === 0
          ? "No new items — everything is up to date."
          : null,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }, [load]);

  const trackOpen = useCallback((itemId: number) => {
    void postEvent(itemId, "open").catch(() => {});
    void postEvent(itemId, "seen").catch(() => {});
    openedRef.current = { id: itemId, at: Date.now() };
  }, []);

  const openReader = useCallback((itemId: number) => {
    setReaderItemId(itemId);
    void postEvent(itemId, "open").catch(() => {});
    void postEvent(itemId, "seen").catch(() => {});
  }, []);

  const closeReader = useCallback(() => {
    setReaderItemId(null);
  }, []);

  useEffect(() => {
    const flushDwell = () => {
      const opened = openedRef.current;
      if (!opened) return;
      openedRef.current = null;
      const seconds = Math.round((Date.now() - opened.at) / 1000);
      if (seconds < 2) return;
      void postEvent(opened.id, "dwell", Math.min(seconds, 600)).catch(
        () => {},
      );
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") flushDwell();
    };
    window.addEventListener("focus", flushDwell);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", flushDwell);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <section>
      <div className="feed-toolbar">
        <span className="status">
          {rankedByProfile
            ? "Ranked by your taste profile"
            : "Newest items — like or save something to train your profile"}
        </span>
        <button
          type="button"
          className="refresh"
          onClick={() => void refresh()}
          disabled={busy === "refresh"}
        >
          {busy === "refresh" ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {loading && <p className="muted">Loading…</p>}
      {error && <p className="error">{error}</p>}

      {!loading && items.length === 0 && (
        <div className="empty">
          <p>No items yet.</p>
          <p className="muted">Add a source and hit Refresh to fetch.</p>
        </div>
      )}

      <ul className="feed">
        {items.map((item) => {
          const explanation = explanations[item.id];
          const isOpen = openExplanation === item.id;
          return (
            <li key={item.id} className="card">
              <div className="card-head">
                <button
                  type="button"
                  className="card-title-btn"
                  onClick={() => openReader(item.id)}
                >
                  {item.title}
                </button>
                <span className="score">{item.score.toFixed(2)}</span>
              </div>

              <div className="meta">
                {item.sourceName && <span>{item.sourceName}</span>}
                {item.sourceCategory && (
                  <span className="category-badge">{item.sourceCategory}</span>
                )}
                {item.publishedAt && (
                  <span>{formatDate(item.publishedAt)}</span>
                )}
                {item.exploration && (
                  <span className="explore-tag">explore</span>
                )}
              </div>

              <div className="actions">
                <button
                  type="button"
                  className={item.feedback.liked ? "active like" : ""}
                  onClick={() => void sendEvent(item.id, "like")}
                  disabled={busy === `like:${item.id}`}
                >
                  Like
                </button>
                <button
                  type="button"
                  className={item.feedback.saved ? "active save" : ""}
                  onClick={() => void sendEvent(item.id, "save")}
                  disabled={busy === `save:${item.id}`}
                >
                  Save
                </button>
                <button
                  type="button"
                  className={item.feedback.disliked ? "active dislike" : ""}
                  onClick={() => void sendEvent(item.id, "dislike")}
                  disabled={busy === `dislike:${item.id}`}
                >
                  Dislike
                </button>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => trackOpen(item.id)}
                  className="action-link"
                >
                  Original
                </a>
                <button
                  type="button"
                  className="why"
                  onClick={() => void toggleExplanation(item.id)}
                >
                  {isOpen ? "Hide why" : "Why?"}
                </button>
              </div>

              {isOpen && (
                <div className="explain">
                  {explanation === undefined && (
                    <p className="muted">Checking…</p>
                  )}
                  {explanation === null && (
                    <p className="muted">No explanation available.</p>
                  )}
                  {explanation && (
                    <>
                      {explanation.profileSimilarity !== null && (
                        <p>
                          Match with your taste profile:{" "}
                          <strong>
                            {explanation.profileSimilarity.toFixed(2)}
                          </strong>
                        </p>
                      )}
                      {explanation.sourceAffinity !== null && (
                        <p>
                          Source affinity:{" "}
                          <strong>{explanation.sourceAffinity.toFixed(2)}</strong>
                        </p>
                      )}
                      {explanation.freshnessScore !== null && (
                        <p>
                          Freshness:{" "}
                          <strong>{explanation.freshnessScore.toFixed(2)}</strong>
                          {explanation.freshnessAgeDays !== null && (
                            <span className="muted">
                              {" "}
                              ({Math.round(explanation.freshnessAgeDays)} days old)
                            </span>
                          )}
                        </p>
                      )}
                      {explanation.explorationReason && (
                        <p>
                          <span className="explore-tag">Discovery</span>{" "}
                          {explanation.explorationReason}
                        </p>
                      )}
                      {explanation.similarLiked.length > 0 ? (
                        <div>
                          <p className="muted">Because you liked:</p>
                          <ul className="similar">
                            {explanation.similarLiked.map((similar) => (
                              <li key={similar.id}>
                                {similar.title}{" "}
                                <span className="muted">
                                  ({similar.similarity.toFixed(2)})
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : (
                        <p className="muted">
                          No liked items to compare yet — currently ranked by
                          recency.
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {readerItemId !== null && (
        <ReaderModal
          itemId={readerItemId}
          url={items.find((i) => i.id === readerItemId)?.url ?? ""}
          onClose={closeReader}
          onTrackOpen={() => {}}
        />
      )}

      {!loading && items.length > 0 && (
        <div className="load-more">
          <button
            type="button"
            className="refresh"
            onClick={() => void loadMore()}
            disabled={loadingMore || exhausted}
          >
            {exhausted
              ? "No more items"
              : loadingMore
                ? "Loading…"
                : "Load more"}
          </button>
          <span className="muted small">{items.length} shown</span>
        </div>
      )}
    </section>
  );
}
