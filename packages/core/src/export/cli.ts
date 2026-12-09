import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  exportSqlite,
  exportToJson,
  importAndEmbed,
  importBookmarksHtml,
  importInstapaperCsv,
  importOpml,
  importPocketCsv,
  importReadwiseJson,
} from "./index.js";

const args = process.argv.slice(2);
const command = args[0];

if (!command) {
  console.error(
    "Usage:\n" +
      "  pnpm export json          Export database to JSON\n" +
      "  pnpm export sqlite        Copy database file\n" +
      "  pnpm import json <file>   Import from Xtra JSON export\n" +
      "  pnpm import opml <file>   Import sources from OPML\n" +
      "  pnpm import pocket <file> Import from Pocket CSV export\n" +
      "  pnpm import instapaper <file>  Import from Instapaper CSV\n" +
      "  pnpm import readwise <file>    Import from Readwise JSON\n" +
      "  pnpm import bookmarks <file>   Import from browser bookmarks HTML",
  );
  process.exit(1);
}

if (command === "json") {
  const result = exportToJson();
  console.log(
    JSON.stringify(
      {
        path: result.path,
        sourceCount: result.sourceCount,
        itemCount: result.itemCount,
        eventCount: result.eventCount,
      },
      null,
      2,
    ),
  );
} else if (command === "sqlite") {
  const path = exportSqlite();
  console.log(JSON.stringify({ path }, null, 2));
} else if (command === "opml") {
  const file = args[1];
  if (!file) {
    console.error("Usage: pnpm import opml <file>");
    process.exit(1);
  }
  const xml = readFileSync(resolve(file), "utf8");
  const result = importOpml(xml);
  console.log(JSON.stringify(result, null, 2));
} else if (command === "pocket") {
  const file = args[1];
  if (!file) {
    console.error("Usage: pnpm import pocket <file>");
    process.exit(1);
  }
  const csv = readFileSync(resolve(file), "utf8");
  const result = await importAndEmbed(importPocketCsv, csv);
  console.log(JSON.stringify(result, null, 2));
} else if (command === "instapaper") {
  const file = args[1];
  if (!file) {
    console.error("Usage: pnpm import instapaper <file>");
    process.exit(1);
  }
  const csv = readFileSync(resolve(file), "utf8");
  const result = await importAndEmbed(importInstapaperCsv, csv);
  console.log(JSON.stringify(result, null, 2));
} else if (command === "readwise") {
  const file = args[1];
  if (!file) {
    console.error("Usage: pnpm import readwise <file>");
    process.exit(1);
  }
  const json = readFileSync(resolve(file), "utf8");
  const result = await importAndEmbed(importReadwiseJson, json);
  console.log(JSON.stringify(result, null, 2));
} else if (command === "bookmarks") {
  const file = args[1];
  if (!file) {
    console.error("Usage: pnpm import bookmarks <file>");
    process.exit(1);
  }
  const html = readFileSync(resolve(file), "utf8");
  const result = await importAndEmbed(importBookmarksHtml, html);
  console.log(JSON.stringify(result, null, 2));
} else {
  console.error(`Unknown command: ${command}`);
  process.exit(1);
}
