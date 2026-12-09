import { useCallback, useEffect, useState } from "react";
import { completeOnboarding, getCatalog } from "./api.ts";
import type { CatalogCategory } from "@xtra/contracts";

interface OnboardingViewProps {
  onComplete: () => void;
}

export function OnboardingView({ onComplete }: OnboardingViewProps) {
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(
    new Set(),
  );
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const catalog = await getCatalog();
        setCategories(catalog);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    };
    void loadCategories();
  }, []);

  const toggleCategory = useCallback((categoryName: string) => {
    setSelectedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(categoryName)) {
        next.delete(categoryName);
      } else {
        next.add(categoryName);
      }
      return next;
    });
  }, []);

  const handleSubmit = useCallback(async () => {
    if (selectedCategories.size === 0) return;

    setSubmitting(true);
    setError(null);

    try {
      await completeOnboarding({
        selectedCategories: Array.from(selectedCategories),
      });
      onComplete();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  }, [selectedCategories, onComplete]);

  if (loading) {
    return (
      <div className="onboarding">
        <div className="onboarding-content">
          <p className="muted">Loading categories...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="onboarding">
      <div className="onboarding-content">
        <div className="onboarding-header">
          <h1>Welcome to Xtra</h1>
          <p className="onboarding-subtitle">
            Select the categories that interest you. We'll automatically subscribe
            you to relevant sources and personalize your feed.
          </p>
        </div>

        {error && <p className="error">{error}</p>}

        <div className="onboarding-categories">
          {categories.map((category) => {
            const isSelected = selectedCategories.has(category.name);
            return (
              <button
                key={category.name}
                type="button"
                className={`category-card ${isSelected ? "selected" : ""}`}
                onClick={() => toggleCategory(category.name)}
              >
                <div className="category-name">{category.name}</div>
                <div className="category-count">
                  {category.feeds.length} sources
                </div>
              </button>
            );
          })}
        </div>

        <div className="onboarding-footer">
          <p className="muted small">
            Selected {selectedCategories.size}{" "}
            {selectedCategories.size === 1 ? "category" : "categories"}
          </p>
          <button
            type="button"
            className="onboarding-submit"
            onClick={handleSubmit}
            disabled={selectedCategories.size === 0 || submitting}
          >
            {submitting ? "Setting up..." : "Get Started"}
          </button>
        </div>
      </div>
    </div>
  );
}
