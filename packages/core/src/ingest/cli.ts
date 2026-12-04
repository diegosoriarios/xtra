import { ingestAll } from "./index.js";

const extractContent = !process.argv.includes("--no-extract");

const summary = await ingestAll({ extractContent });

console.log(
  JSON.stringify(
    {
      fetched: summary.fetched,
      inserted: summary.inserted,
      skipped: summary.skipped,
      errorCount: summary.errorCount,
      results: summary.results,
    },
    null,
    2,
  ),
);
