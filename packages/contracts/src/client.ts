import type {
  AddBlockRuleInput,
  AddSourceInput,
  BlockRule,
  CatalogCategory,
  DetailedProfile,
  Discovery,
  EmbedSummary,
  Explanation,
  ExportResult,
  Feed,
  Health,
  ImportFormat,
  ImportResult,
  IngestSummary,
  ItemDetail,
  LibraryItem,
  OnboardingInput,
  OnboardingResult,
  OnboardingStatus,
  ProfileSnapshot,
  ReaderContent,
  RecordEventInput,
  RecordEventResult,
  SearchResult,
  SourceRow,
  SourceType,
  ValidateResult,
} from "./types";

export type FetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<Response>;

export interface ClientOptions {
  baseUrl: string;
  token?: string | null;
  fetch?: FetchLike;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function normalizeBaseUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  return trimmed.replace(/\/+$/, "");
}

function query(
  params: Record<string, string | number | boolean | undefined | null>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

async function readBody(res: Response): Promise<unknown> {
  const text = await res.text();
  if (text.length === 0) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function errorMessage(data: unknown, res: Response): string {
  if (data && typeof data === "object" && "error" in data) {
    return String((data as { error: unknown }).error);
  }
  return `${res.status} ${res.statusText}`;
}

export interface FeedOptions {
  limit?: number;
  exclude?: number[];
  includeSeen?: boolean;
}

export function createClient(options: ClientOptions) {
  const baseUrl = normalizeBaseUrl(options.baseUrl);
  const token = options.token?.trim() || null;
  const fetchImpl = options.fetch ?? (globalThis.fetch as FetchLike);

  function headersFor(init?: RequestInit): Headers {
    const headers = new Headers(init?.headers);
    if (init?.body && !headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }
    if (token) headers.set("authorization", `Bearer ${token}`);
    return headers;
  }

  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetchImpl(`${baseUrl}${path}`, {
      ...init,
      headers: headersFor(init),
    });
    const data = await readBody(res);
    if (!res.ok) throw new ApiError(errorMessage(data, res), res.status);
    return data as T;
  }

  async function requestText(path: string): Promise<string> {
    const res = await fetchImpl(`${baseUrl}${path}`, { headers: headersFor() });
    if (!res.ok) {
      const data = await readBody(res);
      throw new ApiError(errorMessage(data, res), res.status);
    }
    return res.text();
  }

  async function postJson<T>(path: string, body: unknown): Promise<T> {
    return request<T>(path, { method: "POST", body: JSON.stringify(body) });
  }

  return {
    baseUrl,

    health(): Promise<Health> {
      return request<Health>("/api/health");
    },

    getOnboardingStatus(): Promise<OnboardingStatus> {
      return request<OnboardingStatus>("/api/onboarding/status");
    },

    completeOnboarding(input: OnboardingInput): Promise<OnboardingResult> {
      return postJson<OnboardingResult>("/api/onboarding/complete", input);
    },

    getFeed(opts: FeedOptions = {}): Promise<Feed> {
      const { limit = 50, exclude = [], includeSeen = false } = opts;
      const search = query({
        limit,
        exclude: exclude.length > 0 ? exclude.join(",") : undefined,
        includeSeen: includeSeen ? "1" : undefined,
      });
      return request<Feed>(`/api/feed${search}`);
    },

    postEvent(input: RecordEventInput): Promise<RecordEventResult> {
      return postJson<RecordEventResult>("/api/events", input);
    },

    async getItem(id: number): Promise<ItemDetail> {
      const data = await request<{ item: ItemDetail }>(`/api/items/${id}`);
      return data.item;
    },

    async getItemReader(id: number): Promise<ReaderContent> {
      const data = await request<{ item: ReaderContent }>(
        `/api/items/${id}/read`,
      );
      return data.item;
    },

    async explain(id: number): Promise<Explanation> {
      const data = await request<{ explanation: Explanation }>(
        `/api/items/${id}/explain`,
      );
      return data.explanation;
    },

    async getProfile(): Promise<ProfileSnapshot> {
      const data = await request<{ profile: ProfileSnapshot }>("/api/profile");
      return data.profile;
    },

    async getDetailedProfile(): Promise<DetailedProfile> {
      const data = await request<{ profile: DetailedProfile }>(
        "/api/profile/detailed",
      );
      return data.profile;
    },

    async resetProfile(): Promise<{ success: boolean }> {
      return postJson<{ success: boolean }>("/api/profile/reset", {});
    },

    async getSaved(limit = 50): Promise<LibraryItem[]> {
      const data = await request<{ items: LibraryItem[] }>(
        `/api/saved${query({ limit })}`,
      );
      return data.items;
    },

    async getHistory(limit = 50): Promise<LibraryItem[]> {
      const data = await request<{ items: LibraryItem[] }>(
        `/api/history${query({ limit })}`,
      );
      return data.items;
    },

    getDigestHtml(limit = 20): Promise<string> {
      return requestText(`/api/digest${query({ limit })}`);
    },

    async getDiscovery(limit = 10): Promise<Discovery> {
      return request<Discovery>(`/api/discover${query({ limit })}`);
    },

    async getSources(): Promise<SourceRow[]> {
      const data = await request<{ sources: SourceRow[] }>("/api/sources");
      return data.sources;
    },

    async getCatalog(): Promise<CatalogCategory[]> {
      const data = await request<{ categories: CatalogCategory[] }>(
        "/api/sources/catalog",
      );
      return data.categories;
    },

    async addSource(input: AddSourceInput): Promise<SourceRow> {
      const data = await postJson<{ source: SourceRow }>("/api/sources", input);
      return data.source;
    },

    async setSourceActive(id: number, active: boolean): Promise<SourceRow> {
      const data = await request<{ source: SourceRow }>(`/api/sources/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ active }),
      });
      return data.source;
    },

    async setSourceCategory(
      id: number,
      category: string | null,
    ): Promise<SourceRow> {
      const data = await request<{ source: SourceRow }>(`/api/sources/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ category }),
      });
      return data.source;
    },

    async removeSource(id: number): Promise<void> {
      await request<{ ok: true }>(`/api/sources/${id}`, { method: "DELETE" });
    },

    async validateSource(
      url: string,
      type: SourceType,
    ): Promise<ValidateResult> {
      const res = await fetchImpl(`${baseUrl}/api/sources/validate`, {
        method: "POST",
        headers: headersFor({ body: "{}" }),
        body: JSON.stringify({ url, type }),
      });
      const data = await readBody(res);
      if (data && typeof data === "object" && "ok" in data) {
        return data as ValidateResult;
      }
      if (!res.ok) throw new ApiError(errorMessage(data, res), res.status);
      return { ok: false, error: "invalid response" };
    },

    runFetch(): Promise<IngestSummary> {
      return postJson<IngestSummary>("/api/fetch", {});
    },

    runEmbed(): Promise<EmbedSummary> {
      return postJson<EmbedSummary>("/api/embed", {});
    },

    exportJson(): Promise<ExportResult> {
      return request<ExportResult>("/api/export/json");
    },

    exportSqlite(): Promise<{ path: string }> {
      return request<{ path: string }>("/api/export/sqlite");
    },

    async importData(
      format: ImportFormat,
      content: string,
    ): Promise<ImportResult> {
      return postJson<ImportResult>("/api/import", { format, content });
    },

    async search(searchQuery: string, limit = 50): Promise<SearchResult[]> {
      const data = await request<{ results: SearchResult[] }>(
        `/api/search${query({ q: searchQuery, limit })}`,
      );
      return data.results;
    },

    async getBlockRules(): Promise<BlockRule[]> {
      const data = await request<{ rules: BlockRule[] }>("/api/block-rules");
      return data.rules;
    },

    async addBlockRule(input: AddBlockRuleInput): Promise<BlockRule> {
      const data = await postJson<{ rule: BlockRule }>(
        "/api/block-rules",
        input,
      );
      return data.rule;
    },

    async removeBlockRule(id: number): Promise<void> {
      await request<{ ok: true }>(`/api/block-rules/${id}`, {
        method: "DELETE",
      });
    },
  };
}

export type XtraClient = ReturnType<typeof createClient>;
