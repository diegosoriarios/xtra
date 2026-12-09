import { useCallback, useEffect, useState } from "react";
import { FeedView } from "./FeedView.tsx";
import { LibraryView } from "./LibraryView.tsx";
import { OnboardingView } from "./OnboardingView.tsx";
import { ProfileView } from "./ProfileView.tsx";
import { SearchView } from "./SearchView.tsx";
import { SourcesView } from "./SourcesView.tsx";
import { getOnboardingStatus } from "./api.ts";

type Tab = "feed" | "library" | "sources" | "search" | "profile";

function getTab(): Tab {
  if (window.location.hash === "#/sources") return "sources";
  if (window.location.hash === "#/library") return "library";
  if (window.location.hash === "#/search") return "search";
  if (window.location.hash === "#/profile") return "profile";
  return "feed";
}

export function App() {
  const [tab, setTab] = useState<Tab>(getTab);
  const [onboardingComplete, setOnboardingComplete] = useState<boolean | null>(
    null,
  );

  useEffect(() => {
    const onHashChange = () => setTab(getTab());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    const checkOnboarding = async () => {
      try {
        const status = await getOnboardingStatus();
        setOnboardingComplete(status.completed);
      } catch {
        setOnboardingComplete(true);
      }
    };
    void checkOnboarding();
  }, []);

  const handleOnboardingComplete = useCallback(() => {
    setOnboardingComplete(true);
  }, []);

  if (onboardingComplete === null) {
    return (
      <main className="app">
        <p className="muted">Loading...</p>
      </main>
    );
  }

  if (!onboardingComplete) {
    return <OnboardingView onComplete={handleOnboardingComplete} />;
  }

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
          <a href="#/search" className={tab === "search" ? "active" : ""}>
            Search
          </a>
          <a href="#/profile" className={tab === "profile" ? "active" : ""}>
            Profile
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
      {tab === "search" && <SearchView />}
      {tab === "profile" && <ProfileView />}
      {tab === "sources" && <SourcesView />}
    </main>
  );
}
