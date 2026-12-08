import { useEffect, useState } from "react";
import { FeedView } from "./FeedView.tsx";
import { LibraryView } from "./LibraryView.tsx";
import { SourcesView } from "./SourcesView.tsx";

type Tab = "feed" | "library" | "sources";

function getTab(): Tab {
  if (window.location.hash === "#/sources") return "sources";
  if (window.location.hash === "#/library") return "library";
  return "feed";
}

export function App() {
  const [tab, setTab] = useState<Tab>(getTab);

  useEffect(() => {
    const onHashChange = () => setTab(getTab());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return (
    <main className="app">
      <header className="header">
        <div>
          <h1>Xtra</h1>
          <p className="tagline">Your feed. Your algorithm.</p>
        </div>
        <nav className="nav">
          <a href="#/" className={tab === "feed" ? "active" : ""}>
            Feed
          </a>
          <a href="#/library" className={tab === "library" ? "active" : ""}>
            Library
          </a>
          <a href="#/sources" className={tab === "sources" ? "active" : ""}>
            Sources
          </a>
          <a href="/api/digest" target="_blank" rel="noreferrer">
            Digest
          </a>
        </nav>
      </header>

      {tab === "feed" && <FeedView />}
      {tab === "library" && <LibraryView />}
      {tab === "sources" && <SourcesView />}
    </main>
  );
}
