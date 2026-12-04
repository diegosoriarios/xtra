import { embedPendingItems } from "./store.js";

const batchSize = Number(process.env.XTRA_EMBED_BATCH ?? 16) || 16;

console.log(`Embedding pending items (batch size ${batchSize})…`);
const started = Date.now();
const summary = await embedPendingItems(batchSize);
const seconds = ((Date.now() - started) / 1000).toFixed(1);

console.log(
  JSON.stringify({ ...summary, seconds: Number(seconds) }, null, 2),
);
