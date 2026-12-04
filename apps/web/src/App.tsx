import { useEffect, useState } from "react";
import { FeedView } from "./FeedView.tsx";
import { SourcesView } from "./SourcesView.tsx";

type Tab = "feed" | "sources";

function getTab(): Tab {
  return window.location.hash === "#/sources" ? "sources" : "feed";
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
          <a href="#/sources" className={tab === "sources" ? "active" : ""}>
            Sources
          </a>
        </nav>
      </header>

      {tab === "feed" ? <FeedView /> : <SourcesView />}
    </main>
  );
}
