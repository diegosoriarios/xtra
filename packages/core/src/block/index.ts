import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { blockRules, items } from "../db/schema.js";

export type BlockRuleType = "keyword" | "source" | "author";

export interface BlockRuleRow {
  id: number;
  type: BlockRuleType;
  pattern: string;
  createdAt: Date;
}

export function listBlockRules(): BlockRuleRow[] {
  return db
    .select()
    .from(blockRules)
    .all()
    .map((row) => ({
      id: row.id,
      type: row.type as BlockRuleType,
      pattern: row.pattern,
      createdAt: row.createdAt,
    }));
}

export function addBlockRule(
  type: BlockRuleType,
  pattern: string,
): BlockRuleRow {
  if (!type || !pattern.trim()) {
    throw new Error("type and pattern are required");
  }
  if (!["keyword", "source", "author"].includes(type)) {
    throw new Error(`invalid type: ${type}`);
  }

  const createdAt = new Date();
  const result = db
    .insert(blockRules)
    .values({ type, pattern: pattern.trim(), createdAt })
    .run();

  return {
    id: Number(result.lastInsertRowid),
    type,
    pattern: pattern.trim(),
    createdAt,
  };
}

export function removeBlockRule(id: number): boolean {
  const existing = db
    .select({ id: blockRules.id })
    .from(blockRules)
    .where(eq(blockRules.id, id))
    .all()[0];
  if (!existing) return false;

  db.delete(blockRules).where(eq(blockRules.id, id)).run();
  return true;
}

export function isBlocked(item: {
  title: string;
  content?: string | null;
  sourceId?: number | null;
  sourceName?: string | null;
  author?: string | null;
}): boolean {
  const rules = listBlockRules();
  if (rules.length === 0) return false;

  const text = `${item.title} ${item.content ?? ""}`.toLowerCase();

  for (const rule of rules) {
    if (rule.type === "keyword") {
      const pattern = rule.pattern.toLowerCase();
      if (text.includes(pattern)) {
        return true;
      }
    } else if (rule.type === "source") {
      if (item.sourceName?.toLowerCase() === rule.pattern.toLowerCase()) {
        return true;
      }
    } else if (rule.type === "author") {
      if (item.author?.toLowerCase() === rule.pattern.toLowerCase()) {
        return true;
      }
    }
  }

  return false;
}

export function filterBlockedItemIds(): Set<number> {
  const rules = listBlockRules();
  if (rules.length === 0) return new Set();

  const blockedIds = new Set<number>();

  const keywordRules = rules.filter((r) => r.type === "keyword");
  const sourceRules = rules.filter((r) => r.type === "source");
  const authorRules = rules.filter((r) => r.type === "author");

  if (keywordRules.length > 0) {
    const allItems = db
      .select({
        id: items.id,
        title: items.title,
        content: items.content,
      })
      .from(items)
      .all();

    for (const item of allItems) {
      const text = `${item.title} ${item.content ?? ""}`.toLowerCase();
      for (const rule of keywordRules) {
        if (text.includes(rule.pattern.toLowerCase())) {
          blockedIds.add(item.id);
          break;
        }
      }
    }
  }

  if (sourceRules.length > 0) {
    const sourceItems = db
      .select({
        id: items.id,
        sourceId: items.sourceId,
      })
      .from(items)
      .all();

    const sourcesMap = new Map<number, string>();
    for (const item of sourceItems) {
      if (item.sourceId && !sourcesMap.has(item.sourceId)) {
        sourcesMap.set(item.sourceId, "");
      }
    }

    for (const item of sourceItems) {
      for (const rule of sourceRules) {
        const sourceId = Number(rule.pattern);
        if (!Number.isNaN(sourceId) && item.sourceId === sourceId) {
          blockedIds.add(item.id);
        }
      }
    }
  }

  if (authorRules.length > 0) {
    const authorItems = db
      .select({
        id: items.id,
        author: items.author,
      })
      .from(items)
      .all();

    for (const item of authorItems) {
      if (!item.author) continue;
      for (const rule of authorRules) {
        if (item.author.toLowerCase() === rule.pattern.toLowerCase()) {
          blockedIds.add(item.id);
          break;
        }
      }
    }
  }

  return blockedIds;
}
