import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export type SourceKind =
  | "rss"
  | "hackernews"
  | "arxiv"
  | "reddit"
  | "markdown-index"
  | "youtube";

const SOURCE_KINDS: SourceKind[] = [
  "rss",
  "hackernews",
  "arxiv",
  "reddit",
  "markdown-index",
  "youtube",
];

export function isSourceKind(value: string): value is SourceKind {
  return (SOURCE_KINDS as string[]).includes(value);
}

export interface SourceConfig {
  type: SourceKind;
  name: string;
  url: string;
  active: boolean;
}

interface SourcesFile {
  sources: SourceConfig[];
}

const configPath = resolve(import.meta.dirname, "../../../config/sources.json");

export function loadAllSources(filePath: string = configPath): SourceConfig[] {
  const raw = readFileSync(filePath, "utf8");
  const parsed = JSON.parse(raw) as SourcesFile;
  return parsed.sources;
}

export function loadSources(filePath: string = configPath): SourceConfig[] {
  return loadAllSources(filePath).filter((source) => source.active);
}
