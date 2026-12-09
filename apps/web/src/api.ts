import {
  type AddBlockRuleInput,
  type AddSourceInput,
  type BlockRule,
  createClient,
  type DetailedProfile,
  type Explanation,
  type ExportResult,
  type Feed,
  type ImportFormat,
  type ImportResult,
  type LibraryItem,
  type OnboardingInput,
  type OnboardingResult,
  type OnboardingStatus,
  type ReaderContent,
  type SearchResult,
  type SourceRow,
  type SourceType,
  type ValidateResult,
} from "@xtra/contracts";

export * from "@xtra/contracts";

const client = createClient({ baseUrl: "" });

export async function getFeed(
  limit = 50,
  exclude: number[] = [],
  includeSeen = false,
): Promise<Feed> {
  return client.getFeed({ limit, exclude, includeSeen });
}

export async function postEvent(
  itemId: number,
  type: Parameters<typeof client.postEvent>[0]["type"],
  value = 0,
): Promise<void> {
  await client.postEvent({ itemId, type, value });
}

export async function getExplanation(itemId: number): Promise<Explanation> {
  return client.explain(itemId);
}

export async function getReaderContent(itemId: number): Promise<ReaderContent> {
  return client.getItemReader(itemId);
}

export async function getSaved(limit = 50): Promise<LibraryItem[]> {
  return client.getSaved(limit);
}

export async function getHistory(limit = 50): Promise<LibraryItem[]> {
  return client.getHistory(limit);
}

export async function refreshSources(): Promise<{
  fetched: number;
  inserted: number;
  embedded: number;
}> {
  const fetched = await client.runFetch();
  const embedded = await client.runEmbed();
  return {
    fetched: fetched.fetched,
    inserted: fetched.inserted,
    embedded: embedded.embedded,
  };
}

export async function getSources(): Promise<SourceRow[]> {
  return client.getSources();
}

export async function getCatalog() {
  return client.getCatalog();
}

export async function addSource(input: AddSourceInput): Promise<SourceRow> {
  return client.addSource(input);
}

export async function setSourceActive(
  id: number,
  active: boolean,
): Promise<SourceRow> {
  return client.setSourceActive(id, active);
}

export async function setSourceCategory(
  id: number,
  category: string | null,
): Promise<SourceRow> {
  return client.setSourceCategory(id, category);
}

export async function removeSource(id: number): Promise<void> {
  await client.removeSource(id);
}

export async function validateSource(
  url: string,
  type: SourceType,
): Promise<ValidateResult> {
  try {
    return await client.validateSource(url, type);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function exportJson(): Promise<ExportResult> {
  return client.exportJson();
}

export async function importData(
  format: ImportFormat,
  content: string,
): Promise<ImportResult> {
  return client.importData(format, content);
}

export async function search(
  query: string,
  limit = 50,
): Promise<SearchResult[]> {
  return client.search(query, limit);
}

export async function getBlockRules(): Promise<BlockRule[]> {
  return client.getBlockRules();
}

export async function addBlockRule(
  input: AddBlockRuleInput,
): Promise<BlockRule> {
  return client.addBlockRule(input);
}

export async function removeBlockRule(id: number): Promise<void> {
  await client.removeBlockRule(id);
}

export async function getOnboardingStatus(): Promise<OnboardingStatus> {
  return client.getOnboardingStatus();
}

export async function completeOnboarding(
  input: OnboardingInput,
): Promise<OnboardingResult> {
  return client.completeOnboarding(input);
}

export async function getDetailedProfile(): Promise<DetailedProfile> {
  return client.getDetailedProfile();
}

export async function resetProfile(): Promise<{ success: boolean }> {
  return client.resetProfile();
}
