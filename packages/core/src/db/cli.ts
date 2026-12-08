import { dbPath, initDb } from "./index.js";

initDb();

console.log(`Migrations applied. Database at ${dbPath}`);
