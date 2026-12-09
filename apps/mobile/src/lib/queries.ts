import {
  type InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type {
  AddSourceInput,
  Feed,
  FeedItem,
  ReaderContent,
  SourceType,
} from "./api";
import { sendEvent } from "./eventQueue";
import { useApiClient, useSettings } from "./settings";

export const PAGE_SIZE = 30;

export type FeedbackType = "like" | "save" | "dislike";

function applyFeedback(item: FeedItem, type: FeedbackType): FeedItem {
  if (type === "like") {
    return {
      ...item,
      feedback: { ...item.feedback, liked: true, disliked: false },
    };
  }
  if (type === "dislike") {
    return {
      ...item,
      feedback: { ...item.feedback, liked: false, disliked: true },
    };
  }
  return { ...item, feedback: { ...item.feedback, saved: true } };
}

function updatePages(
  data: InfiniteData<Feed> | undefined,
  itemId: number,
  type: FeedbackType,
): InfiniteData<Feed> | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.map((item) =>
        item.id === itemId ? applyFeedback(item, type) : item,
      ),
    })),
  };
}

export function feedKey(baseUrl: string | undefined) {
  return ["feed", baseUrl] as const;
}

export function useFeedQuery() {
  const client = useApiClient();
  const { settings } = useSettings();

  return useInfiniteQuery({
    queryKey: feedKey(settings?.baseUrl),
    enabled: Boolean(settings),
    initialPageParam: [] as number[],
    queryFn: ({ pageParam }) =>
      client.getFeed({ limit: PAGE_SIZE, exclude: pageParam }),
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.items.length < PAGE_SIZE) return undefined;
      return allPages.flatMap((page) => page.items.map((item) => item.id));
    },
  });
}

export function useFeedbackMutation() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const { settings } = useSettings();
  const key = feedKey(settings?.baseUrl);

  return useMutation({
    mutationFn: (input: { itemId: number; type: FeedbackType }) =>
      sendEvent(client, { itemId: input.itemId, type: input.type }),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<InfiniteData<Feed>>(key);
      queryClient.setQueryData<InfiniteData<Feed>>(key, (data) =>
        updatePages(data, input.itemId, input.type),
      );
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(key, context.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

export function useProfileQuery() {
  const client = useApiClient();
  const { settings } = useSettings();

  return useQuery({
    queryKey: ["profile", settings?.baseUrl],
    enabled: Boolean(settings),
    queryFn: () => client.getProfile(),
  });
}

export function useItemQuery(id: number) {
  const client = useApiClient();
  const { settings } = useSettings();

  return useQuery({
    queryKey: ["item", settings?.baseUrl, id],
    enabled: Boolean(settings) && Number.isInteger(id),
    queryFn: () => client.getItem(id),
  });
}

export function useExplanationQuery(id: number) {
  const client = useApiClient();
  const { settings } = useSettings();

  return useQuery({
    queryKey: ["explanation", settings?.baseUrl, id],
    enabled: Boolean(settings) && Number.isInteger(id),
    queryFn: () => client.explain(id),
  });
}

export function useReaderContentQuery(id: number) {
  const client = useApiClient();
  const { settings } = useSettings();

  return useQuery<ReaderContent>({
    queryKey: ["readerContent", settings?.baseUrl, id],
    enabled: Boolean(settings) && Number.isInteger(id),
    queryFn: () => client.getItemReader(id),
    staleTime: 1000 * 60 * 60 * 24,
  });
}

export function useSavedQuery() {
  const client = useApiClient();
  const { settings } = useSettings();

  return useQuery({
    queryKey: ["saved", settings?.baseUrl],
    enabled: Boolean(settings),
    queryFn: () => client.getSaved(),
  });
}

export function useHistoryQuery() {
  const client = useApiClient();
  const { settings } = useSettings();

  return useQuery({
    queryKey: ["history", settings?.baseUrl],
    enabled: Boolean(settings),
    queryFn: () => client.getHistory(),
  });
}

export function useSourcesQuery() {
  const client = useApiClient();
  const { settings } = useSettings();

  return useQuery({
    queryKey: ["sources", settings?.baseUrl],
    enabled: Boolean(settings),
    queryFn: () => client.getSources(),
  });
}

export function useCatalogQuery() {
  const client = useApiClient();
  const { settings } = useSettings();

  return useQuery({
    queryKey: ["catalog", settings?.baseUrl],
    enabled: Boolean(settings),
    queryFn: () => client.getCatalog(),
  });
}

export function useDigestQuery() {
  const client = useApiClient();
  const { settings } = useSettings();

  return useQuery({
    queryKey: ["digest", settings?.baseUrl],
    enabled: Boolean(settings),
    staleTime: 60_000,
    queryFn: () => client.getDigestHtml(),
  });
}

function useSourceInvalidation() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["sources"] });
    void queryClient.invalidateQueries({ queryKey: ["catalog"] });
    void queryClient.invalidateQueries({ queryKey: ["feed"] });
  };
}

export function useAddSourceMutation() {
  const client = useApiClient();
  const invalidate = useSourceInvalidation();

  return useMutation({
    mutationFn: (input: AddSourceInput) => client.addSource(input),
    onSuccess: invalidate,
  });
}

export function useSetSourceActiveMutation() {
  const client = useApiClient();
  const invalidate = useSourceInvalidation();

  return useMutation({
    mutationFn: (input: { id: number; active: boolean }) =>
      client.setSourceActive(input.id, input.active),
    onSuccess: invalidate,
  });
}

export function useRemoveSourceMutation() {
  const client = useApiClient();
  const invalidate = useSourceInvalidation();

  return useMutation({
    mutationFn: (id: number) => client.removeSource(id),
    onSuccess: invalidate,
  });
}

export function useValidateSourceMutation() {
  const client = useApiClient();

  return useMutation({
    mutationFn: (input: { url: string; type: SourceType }) =>
      client.validateSource(input.url, input.type),
  });
}

export function useRefreshMutation() {
  const client = useApiClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const fetched = await client.runFetch();
      const embedded = await client.runEmbed();
      return {
        fetched: fetched.fetched,
        inserted: fetched.inserted,
        embedded: embedded.embedded,
        itemErrorCount: fetched.itemErrorCount,
      };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["feed"] });
      void queryClient.invalidateQueries({ queryKey: ["sources"] });
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}
