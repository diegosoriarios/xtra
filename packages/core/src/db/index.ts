import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import * as schema from "./schema.js";

const defaultPath = resolve(import.meta.dirname, "../../../../data/xtra.sqlite");
const dbPath = process.env.XTRA_DB ?? defaultPath;

mkdirSync(dirname(dbPath), { recursive: true });

const sqlite: InstanceType<typeof Database> = new Database(dbPath);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite, { schema });
export { sqlite, dbPath };

export function initDb(): void {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS sources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      url TEXT NOT NULL,
      name TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      url TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      source_id INTEGER REFERENCES sources(id),
      author TEXT,
      published_at INTEGER,
      summary TEXT,
      content TEXT,
      embedding BLOB,
      fetched_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL REFERENCES items(id),
      type TEXT NOT NULL,
      value REAL NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS profile (
      id INTEGER PRIMARY KEY,
      vector BLOB,
      weights TEXT,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_items_published_at ON items(published_at);
    CREATE INDEX IF NOT EXISTS idx_items_source_id ON items(source_id);
    CREATE INDEX IF NOT EXISTS idx_events_item_id ON events(item_id);
    CREATE INDEX IF NOT EXISTS idx_events_type ON events(type);
  `);
}

initDb();
