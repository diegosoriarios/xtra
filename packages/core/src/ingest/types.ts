export interface NormalizedItem {
  url: string;
  title: string;
  author?: string | null;
  publishedAt?: Date | null;
  summary?: string | null;
  content?: string | null;
  contentHtml?: string | null;
}

export interface SourceIngestResult {
  source: string;
  type: string;
  fetched: number;
  inserted: number;
  skipped: number;
  errors: string[];
  itemErrors: string[];
}

export interface IngestOptions {
  perSourceLimit?: number;
  hnCount?: number;
  extractContent?: boolean;
  maxExtract?: number;
}

export interface IngestSummary {
  fetched: number;
  inserted: number;
  skipped: number;
  errorCount: number;
  itemErrorCount: number;
  results: SourceIngestResult[];
}
