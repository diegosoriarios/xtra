import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema.js";

const defaultPath = resolve(
  import.meta.dirname,
  "../../../../data/xtra.sqlite",
);
const dbPath = process.env.XTRA_DB ?? defaultPath;

mkdirSync(dirname(dbPath), { recursive: true });

const sqlite: InstanceType<typeof Database> = new Database(dbPath);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite, { schema });
export { dbPath, sqlite };

const migrationsFolder = resolve(import.meta.dirname, "../../drizzle");

export function initDb(): void {
  migrate(db, { migrationsFolder });
}

initDb();
