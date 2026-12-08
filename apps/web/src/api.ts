import {
  type AddSourceInput,
  createClient,
  type Explanation,
  type Feed,
  type LibraryItem,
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
