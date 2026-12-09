import {
  blob,
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const sources = sqliteTable("sources", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  type: text("type").notNull(),
  url: text("url").notNull(),
  name: text("name").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  category: text("category"),
});

export const items = sqliteTable(
  "items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    url: text("url").notNull(),
    title: text("title").notNull(),
    sourceId: integer("source_id").references(() => sources.id),
    author: text("author"),
    publishedAt: integer("published_at", { mode: "timestamp" }),
    summary: text("summary"),
    content: text("content"),
    contentHtml: text("content_html"),
    embedding: blob("embedding", { mode: "buffer" }),
    fetchedAt: integer("fetched_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    uniqueIndex("items_url_unique").on(table.url),
    index("idx_items_published_at").on(table.publishedAt),
    index("idx_items_source_id").on(table.sourceId),
  ],
);

export const events = sqliteTable(
  "events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    itemId: integer("item_id")
      .notNull()
      .references(() => items.id),
    type: text("type").notNull(),
    value: real("value").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("idx_events_item_id").on(table.itemId),
    index("idx_events_type").on(table.type),
  ],
);

export const profile = sqliteTable("profile", {
  id: integer("id").primaryKey(),
  vector: blob("vector", { mode: "buffer" }),
  weights: text("weights"),
  contributors: integer("contributors").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  onboardingCompleted: integer("onboarding_completed", { mode: "boolean" })
    .notNull()
    .default(false),
});

export const blockRules = sqliteTable("block_rules", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  type: text("type").notNull(),
  pattern: text("pattern").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export type Source = typeof sources.$inferSelect;
export type NewSource = typeof sources.$inferInsert;
export type Item = typeof items.$inferSelect;
export type NewItem = typeof items.$inferInsert;
export type Event = typeof events.$inferSelect;
export type NewEvent = typeof events.$inferInsert;
export type Profile = typeof profile.$inferSelect;
export type NewProfile = typeof profile.$inferInsert;
export type BlockRule = typeof blockRules.$inferSelect;
export type NewBlockRule = typeof blockRules.$inferInsert;
