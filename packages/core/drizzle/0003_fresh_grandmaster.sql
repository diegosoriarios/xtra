CREATE TABLE `block_rules` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`pattern` text NOT NULL,
	`created_at` integer NOT NULL
);--> statement-breakpoint
CREATE VIRTUAL TABLE `items_fts` USING fts5(
  `title`,
  `summary`,
  `content`,
  content='items',
  content_rowid='id',
  tokenize='porter unicode61'
);--> statement-breakpoint
CREATE TRIGGER items_fts_ai AFTER INSERT ON items BEGIN
  INSERT INTO items_fts(rowid, title, summary, content)
  VALUES (new.id, new.title, new.summary, new.content);
END;--> statement-breakpoint
CREATE TRIGGER items_fts_ad AFTER DELETE ON items BEGIN
  INSERT INTO items_fts(items_fts, rowid, title, summary, content)
  VALUES ('delete', old.id, old.title, old.summary, old.content);
END;--> statement-breakpoint
CREATE TRIGGER items_fts_au AFTER UPDATE ON items BEGIN
  INSERT INTO items_fts(items_fts, rowid, title, summary, content)
  VALUES ('delete', old.id, old.title, old.summary, old.content);
  INSERT INTO items_fts(rowid, title, summary, content)
  VALUES (new.id, new.title, new.summary, new.content);
END;--> statement-breakpoint
INSERT INTO items_fts(rowid, title, summary, content)
SELECT id, title, summary, content FROM items WHERE title IS NOT NULL;
