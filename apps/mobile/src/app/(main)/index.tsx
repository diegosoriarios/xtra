import { useQueryClient } from "@tanstack/react-query";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useRef } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { FeedCard } from "../../components/FeedCard";
import { ApiError, type FeedItem } from "../../lib/api";
import { feedKey, useFeedbackMutation, useFeedQuery } from "../../lib/queries";
import { useSettings } from "../../lib/settings";
import { colors, spacing } from "../../theme";

export default function FeedScreen() {
  const { settings } = useSettings();
  const query = useFeedQuery();
  const feedback = useFeedbackMutation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const focusedRef = useRef(false);

  const items = useMemo(
    () => query.data?.pages.flatMap((page) => page.items) ?? [],
    [query.data],
  );
  const rankedByProfile = query.data?.pages[0]?.rankedByProfile ?? false;

  useFocusEffect(
    useCallback(() => {
      if (!focusedRef.current) {
        focusedRef.current = true;
        return;
      }
      void queryClient.invalidateQueries({
        queryKey: feedKey(settings?.baseUrl),
      });
    }, [queryClient, settings?.baseUrl]),
  );

  const handleOpen = useCallback(
    (item: FeedItem) => {
      router.push({
        pathname: "/item/[id]",
        params: { id: String(item.id) },
      });
    },
    [router],
  );

  if (!settings) return null;

  const error = query.error;
  const unauthorized = error instanceof ApiError && error.status === 401;

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.list}
      data={items}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => (
        <FeedCard
          item={item}
          pending={feedback.isPending && feedback.variables?.itemId === item.id}
          onOpen={handleOpen}
          onFeedback={(type) => feedback.mutate({ itemId: item.id, type })}
        />
      )}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.status}>
            {rankedByProfile
              ? "Ranked by your taste profile"
              : "Newest items — like or save to train your profile"}
          </Text>
          {error ? (
            items.length > 0 ? (
              <Text style={styles.offline}>
                Offline — showing cached items.
              </Text>
            ) : (
              <Text style={styles.error}>
                {unauthorized
                  ? "Unauthorized — check your token in Settings."
                  : error instanceof Error
                    ? error.message
                    : String(error)}
              </Text>
            )
          ) : null}
        </View>
      }
      ListEmptyComponent={
        query.isLoading ? undefined : (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No items yet</Text>
            <Text style={styles.emptyText}>
              Pull to refresh, or add sources on the desktop.
            </Text>
          </View>
        )
      }
      ListFooterComponent={
        query.isFetchingNextPage ? (
          <ActivityIndicator color={colors.accent} style={styles.footer} />
        ) : items.length > 0 && !query.hasNextPage ? (
          <Text style={styles.footerText}>No more items</Text>
        ) : undefined
      }
      onEndReached={() => {
        if (query.hasNextPage && !query.isFetchingNextPage) {
          void query.fetchNextPage();
        }
      }}
      onEndReachedThreshold={0.4}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching && !query.isFetchingNextPage}
          onRefresh={() => {
            void query.refetch();
          }}
          tintColor={colors.muted}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  list: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xl * 2,
  },
  header: {
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  status: {
    color: colors.muted,
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  error: {
    color: colors.dislike,
    fontSize: 14,
  },
  offline: {
    color: colors.save,
    fontSize: 12,
  },
  empty: {
    paddingVertical: spacing.xl * 2,
    alignItems: "center",
    gap: spacing.sm,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "600",
  },
  emptyText: {
    color: colors.muted,
    fontSize: 14,
    textAlign: "center",
  },
  footer: {
    paddingVertical: spacing.lg,
  },
  footerText: {
    color: colors.muted,
    fontSize: 12,
    textAlign: "center",
    paddingVertical: spacing.lg,
  },
});
