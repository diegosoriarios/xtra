import { useCallback, useEffect, useRef, useState } from "react";
import type { ReaderContent } from "./api.ts";
import { getReaderContent, postEvent } from "./api.ts";

interface ReaderModalProps {
  itemId: number;
  url: string;
  onClose: () => void;
  onTrackOpen: (itemId: number) => void;
}

export function ReaderModal({
  itemId,
  url,
  onClose,
  onTrackOpen,
}: ReaderModalProps) {
  const [content, setContent] = useState<ReaderContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const openedRef = useRef<{ at: number } | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const data = await getReaderContent(itemId);
        setContent(data);
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    })();
    onTrackOpen(itemId);
    openedRef.current = { at: Date.now() };
  }, [itemId, onTrackOpen]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [onClose]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  useEffect(() => {
    const flushDwell = () => {
      const opened = openedRef.current;
      if (!opened) return;
      openedRef.current = null;
      const seconds = Math.round((Date.now() - opened.at) / 1000);
      if (seconds < 2) return;
      void postEvent(itemId, "dwell", Math.min(seconds, 600)).catch(() => {});
    };
    return () => {
      flushDwell();
    };
  }, [itemId]);

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) {
        onClose();
      }
    },
    [onClose],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    },
    [onClose],
  );

  const archiveUrl = `https://web.archive.org/web/${url}`;

  return (
    <div
      className="reader-backdrop"
      onClick={handleBackdropClick}
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
    >
      <div className="reader-modal">
        <div className="reader-header">
          <div className="reader-title-row">
            <h2 className="reader-title">
              {loading ? "Loading…" : (content?.title ?? "Article")}
            </h2>
          </div>
          <div className="reader-actions">
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="reader-link"
            >
              Original
            </a>
            <a
              href={archiveUrl}
              target="_blank"
              rel="noreferrer"
              className="reader-link"
            >
              Archive
            </a>
            <button
              type="button"
              className="reader-close"
              onClick={onClose}
              aria-label="Close reader"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="reader-body">
          {loading && <p className="muted">Loading article…</p>}
          {error && <p className="error">{error}</p>}
          {!loading && !error && content?.contentHtml ? (
            <div
              className="reader-content"
              dangerouslySetInnerHTML={{ __html: content.contentHtml }}
            />
          ) : !loading && !error && !content?.contentHtml ? (
            <div className="reader-fallback">
              <p className="muted">
                This article cannot be displayed in reader mode.
              </p>
              <div className="reader-fallback-actions">
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="reader-fallback-btn"
                >
                  Open in browser
                </a>
                <a
                  href={archiveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="reader-fallback-btn secondary"
                >
                  Try Archive.org
                </a>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
