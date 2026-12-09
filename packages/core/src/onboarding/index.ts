import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { events, items, profile, sources } from "../db/schema.js";
import { addSource, loadCatalog } from "../sources/repository.js";
import { recomputeProfile } from "../profile/index.js";

export interface OnboardingInput {
  selectedCategories: string[];
}

export interface OnboardingResult {
  sourcesAdded: number;
  profileSeeded: boolean;
  onboardingCompleted: boolean;
}

/**
 * Complete onboarding flow:
 * 1. Add sources from selected categories
 * 2. Generate seed profile based on categories
 * 3. Mark onboarding as completed
 */
export async function completeOnboarding(
  input: OnboardingInput,
): Promise<OnboardingResult> {
  const { selectedCategories } = input;

  // Step 1: Add sources from selected categories
  const sourcesAdded = await addSourcesFromCategories(selectedCategories);

  // Step 2: Generate seed profile based on categories
  const profileSeeded = await generateSeedProfile(selectedCategories);

  // Step 3: Mark onboarding as completed
  const now = new Date();
  const existingProfile = db
    .select()
    .from(profile)
    .where(eq(profile.id, 1))
    .all()[0];

  if (existingProfile) {
    db.update(profile)
      .set({
        onboardingCompleted: true,
        updatedAt: now,
      })
      .where(eq(profile.id, 1))
      .run();
  } else {
    db.insert(profile)
      .values({
        id: 1,
        onboardingCompleted: true,
        contributors: 0,
        updatedAt: now,
      })
      .run();
  }

  return {
    sourcesAdded,
    profileSeeded,
    onboardingCompleted: true,
  };
}

/**
 * Check if onboarding has been completed
 */
export function isOnboardingCompleted(): boolean {
  const row = db
    .select({ onboardingCompleted: profile.onboardingCompleted })
    .from(profile)
    .where(eq(profile.id, 1))
    .all()[0];
  return row?.onboardingCompleted ?? false;
}

/**
 * Add sources from the catalog for selected categories
 */
async function addSourcesFromCategories(
  categories: string[],
): Promise<number> {
  const catalog = loadCatalog();
  let sourcesAdded = 0;

  // Get existing source URLs to avoid duplicates
  const existingUrls = new Set(
    db
      .select({ url: sources.url })
      .from(sources)
      .all()
      .map((s) => s.url),
  );

  for (const categoryName of categories) {
    const category = catalog.find((c) => c.name === categoryName);
    if (!category) continue;

    for (const feed of category.feeds) {
      if (existingUrls.has(feed.url)) continue;

      try {
        addSource({
          name: feed.name,
          type: feed.type,
          url: feed.url,
          category: categoryName,
        });
        existingUrls.add(feed.url);
        sourcesAdded++;
      } catch (error) {
        // Skip sources that fail to add (e.g., validation errors)
        console.error(`Failed to add source ${feed.name}:`, error);
      }
    }
  }

  return sourcesAdded;
}

/**
 * Generate a seed profile vector based on selected categories
 * This creates synthetic "like" events for items in those categories
 */
async function generateSeedProfile(categories: string[]): Promise<boolean> {
  if (categories.length === 0) return false;

  // Get source IDs for selected categories
  const categorySources = db
    .select({ id: sources.id })
    .from(sources)
    .where(eq(sources.category, categories[0] ?? ""))
    .all();

  if (categorySources.length === 0) return false;

  // Create synthetic "like" events for items in these categories
  // This will seed the profile with preferences for the selected categories
  const now = new Date();
  let eventsCreated = 0;

  for (const source of categorySources) {
    // Get a few items from this source
    const sourceItems = db
      .select({ id: items.id })
      .from(items)
      .where(eq(items.sourceId, source.id))
      .limit(3)
      .all();

    for (const item of sourceItems) {
      // Check if event already exists
      const existingEvent = db
        .select({ id: events.id })
        .from(events)
        .where(eq(events.itemId, item.id))
        .all()[0];

      if (!existingEvent) {
        db.insert(events)
          .values({
            itemId: item.id,
            type: "like",
            value: 0,
            createdAt: now,
          })
          .run();
        eventsCreated++;
      }
    }
  }

  if (eventsCreated > 0) {
    // Recompute profile based on the synthetic events
    recomputeProfile(now);
    return true;
  }

  return false;
}
