import { eq, isNull } from "drizzle-orm";
import { db } from "../db/index.js";
import { items } from "../db/schema.js";
import { embedTexts } from "./index.js";

export interface EmbedSummary {
  pending: number;
  embedded: number;
  dimensions: number;
}

export function vectorToBuffer(vector: Float32Array): Buffer {
  return Buffer.from(vector.buffer, vector.byteOffset, vector.byteLength);
}

export function bufferToVector(buffer: Buffer): Float32Array {
  const ab = buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength,
  ) as ArrayBuffer;
  return new Float32Array(ab);
}

function buildText(item: {
  title: string;
  summary: string | null;
  content: string | null;
}): string {
  const parts = [item.title];
  if (item.summary) parts.push(item.summary);
  if (item.content) parts.push(item.content.slice(0, 1200));
  return parts.join("\n\n").trim();
}

export async function embedPendingItems(
  batchSize = 16,
): Promise<EmbedSummary> {
  const pending = db
    .select({
      id: items.id,
      title: items.title,
      summary: items.summary,
      content: items.content,
    })
    .from(items)
    .where(isNull(items.embedding))
    .all();

  let embedded = 0;
  let dimensions = 0;

  for (let i = 0; i < pending.length; i += batchSize) {
    const batch = pending.slice(i, i + batchSize);
    const vectors = await embedTexts(batch.map(buildText));

    db.transaction((tx) => {
      for (let j = 0; j < vectors.length; j++) {
        const vector = vectors[j];
        const row = batch[j];
        if (!vector || !row) continue;
        dimensions = vector.length;
        tx.update(items)
          .set({ embedding: vectorToBuffer(vector) })
          .where(eq(items.id, row.id))
          .run();
        embedded += 1;
      }
    });
  }

  return { pending: pending.length, embedded, dimensions };
}
