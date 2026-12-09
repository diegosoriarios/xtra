import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useCallback } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApiClient, useSettings } from "../../lib/settings";
import { colors, spacing } from "../../theme";

interface DiscoveryItem {
  id: number;
  title: string;
  url: string;
  sourceName: string | null;
  category: string | null;
  publishedAt: string | null;
  score: number;
  reason: string;
  feedback: { liked: boolean; disliked: boolean; saved: boolean };
}

interface DiscoveryResponse {
  items: DiscoveryItem[];
  underrepresentedCategories: string[];
}

function formatDate(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function DiscoverScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const client = useApiClient();
  const { settings } = useSettings();

  const discoveryQuery = useQuery({
    queryKey: ["discover", settings?.baseUrl],
    queryFn: () => client.getDiscovery(10),
    enabled: Boolean(settings),
  });

  const renderItem = useCallback(
    ({ item }: { item: DiscoveryItem }) => (
      <Pressable
        style={styles.card}
        onPress={() => router.push(`/item/${item.id}`)}
      >
        <Text style={styles.cardTitle}>{item.title}</Text>
        <View style={styles.cardMeta}>
          {item.sourceName && (
            <Text style={styles.cardSource}>{item.sourceName}</Text>
          )}
          {item.publishedAt && (
            <Text style={styles.cardDate}>{formatDate(item.publishedAt)}</Text>
          )}
        </View>
        <View style={styles.reasonBadge}>
          <Ionicons name="compass-outline" size={14} color={colors.save} />
          <Text style={styles.reasonText}>{item.reason}</Text>
        </View>
      </Pressable>
    ),
    [router],
  );

  if (discoveryQuery.isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  const data = discoveryQuery.data as DiscoveryResponse | undefined;
  const items = data?.items ?? [];
  const underrepresented = data?.underrepresentedCategories ?? [];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {underrepresented.length > 0 && (
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Explore new topics</Text>
          <Text style={styles.headerSubtitle}>
            Content from categories you haven't engaged with much
          </Text>
        </View>
      )}

      <FlatList
        data={items}
        renderItem={renderItem}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              No discovery items yet. Like some content to help us find new
              topics for you!
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg,
  },
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  headerTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: "700",
    marginBottom: spacing.xs,
  },
  headerSubtitle: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  list: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 20,
    marginBottom: spacing.sm,
  },
  cardMeta: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  cardSource: {
    color: colors.accent,
    fontSize: 12,
  },
  cardDate: {
    color: colors.muted,
    fontSize: 12,
  },
  reasonBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    backgroundColor: "rgba(251, 191, 36, 0.1)",
    borderRadius: 6,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  reasonText: {
    color: colors.save,
    fontSize: 12,
    fontWeight: "500",
  },
  empty: {
    alignItems: "center",
    paddingTop: spacing.xl,
  },
  emptyText: {
    color: colors.muted,
    fontSize: 14,
    textAlign: "center",
    paddingHorizontal: spacing.xl,
    lineHeight: 20,
  },
});
