import { useCallback, useEffect, useState } from "react";
import { getDetailedProfile, resetProfile } from "./api.ts";
import type { DetailedProfile } from "@xtra/contracts";

export function ProfileView() {
  const [profile, setProfile] = useState<DetailedProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      const data = await getDetailedProfile();
      setProfile(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleReset = useCallback(async () => {
    if (!window.confirm("Reset your profile? This will clear all your likes, saves, and other feedback. This cannot be undone.")) {
      return;
    }
    setResetting(true);
    try {
      await resetProfile();
      await loadProfile();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setResetting(false);
    }
  }, [loadProfile]);

  if (loading) {
    return (
      <section>
        <div className="section-head">
          <h2>Your Taste Profile</h2>
        </div>
        <p className="muted">Loading profile...</p>
      </section>
    );
  }

  if (error) {
    return (
      <section>
        <div className="section-head">
          <h2>Your Taste Profile</h2>
        </div>
        <p className="error">{error}</p>
      </section>
    );
  }

  if (!profile) {
    return null;
  }

  const hasEngagement = profile.eventCount > 0;

  return (
    <section>
      <div className="section-head">
        <h2>Your Taste Profile</h2>
        {profile.updatedAt && (
          <span className="muted small">
            Last updated {new Date(profile.updatedAt).toLocaleString()}
          </span>
        )}
      </div>

      {/* Stats Overview */}
      <div className="profile-stats">
        <div className="stat-card">
          <div className="stat-value">{profile.eventCount}</div>
          <div className="stat-label">Total Interactions</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{profile.contributors}</div>
          <div className="stat-label">Items Contributing</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{profile.hasVector ? "Active" : "Inactive"}</div>
          <div className="stat-label">Taste Vector</div>
        </div>
      </div>

      {!hasEngagement ? (
        <div className="empty-profile">
          <p className="muted">
            No interactions yet. Like, save, or engage with content to build your taste profile.
          </p>
        </div>
      ) : (
        <>
          {/* Category Engagement */}
          {profile.categoryEngagement.length > 0 && (
            <div className="profile-section">
              <h3>Category Engagement</h3>
              <p className="section-description muted">
                Which content categories you engage with most
              </p>
              <div className="category-bars">
                {profile.categoryEngagement.map((cat) => {
                  const maxScore = profile.categoryEngagement[0]?.score ?? 1;
                  const percentage = Math.max(0, (cat.score / maxScore) * 100);
                  const isPositive = cat.score > 0;
                  return (
                    <div key={cat.category} className="category-bar-item">
                      <div className="category-bar-header">
                        <span className="category-name">{cat.category}</span>
                        <span className="category-stats">
                          {cat.itemCount} items · {cat.score.toFixed(1)} score
                        </span>
                      </div>
                      <div className="category-bar-track">
                        <div
                          className={`category-bar-fill ${isPositive ? "positive" : "negative"}`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Source Affinities */}
          {profile.sourceAffinities.length > 0 && (
            <div className="profile-section">
              <h3>Source Affinities</h3>
              <p className="section-description muted">
                Your affinity for each source (based on interactions)
              </p>
              <div className="source-list-detailed">
                {profile.sourceAffinities.slice(0, 10).map((source) => {
                  const isPositive = source.affinity > 0;
                  return (
                    <div key={source.sourceId} className="source-affinity-item">
                      <div className="source-affinity-info">
                        <span className="source-name">{source.sourceName}</span>
                        <span className="source-event-count">
                          {source.eventCount} interactions
                        </span>
                      </div>
                      <div className="source-affinity-badge-container">
                        <span
                          className={`source-affinity-badge ${
                            isPositive ? "positive" : "negative"
                          }`}
                        >
                          {isPositive ? "+" : ""}
                          {source.affinity.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Event Breakdown */}
          {profile.eventBreakdown.length > 0 && (
            <div className="profile-section">
              <h3>Interaction Breakdown</h3>
              <p className="section-description muted">
                How you've engaged with content
              </p>
              <div className="event-breakdown">
                {profile.eventBreakdown.map((event) => {
                  const percentage = (event.count / profile.eventCount) * 100;
                  return (
                    <div key={event.type} className="event-breakdown-item">
                      <div className="event-breakdown-header">
                        <span className="event-type">{event.type}</span>
                        <span className="event-count">
                          {event.count} ({percentage.toFixed(0)}%)
                        </span>
                      </div>
                      <div className="event-bar-track">
                        <div
                          className="event-bar-fill"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Reset Profile */}
      <div className="profile-section profile-actions">
        <h3>Profile Management</h3>
        <p className="section-description muted">
          Reset your profile to start fresh. This will clear all your interactions and recompute your taste vector from scratch.
        </p>
        <button
          type="button"
          className="reset-button"
          onClick={handleReset}
          disabled={resetting || !hasEngagement}
        >
          {resetting ? "Resetting..." : "Reset Profile"}
        </button>
      </div>
    </section>
  );
}
