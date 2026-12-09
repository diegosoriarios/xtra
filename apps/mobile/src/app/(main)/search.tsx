import { Ionicons } from "@expo/vector-icons";
import type { SearchResult } from "@xtra/contracts";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApiClient, useSettings } from "../../lib/settings";
import { colors, spacing } from "../../theme";

function formatDate(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function SearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const client = useApiClient();
  const { settings } = useSettings();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const handleSearch = useCallback(async () => {
    if (!query.trim() || !settings) return;
    setLoading(true);
    setSearched(true);
    try {
      const searchResults = await client.search(query);
      setResults(searchResults);
    } catch (error) {
      console.error("Search failed:", error);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [query, settings, client]);

  const renderItem = useCallback(
    ({ item }: { item: SearchResult }) => (
      <Pressable
        style={styles.resultCard}
        onPress={() => router.push(`/item/${item.id}`)}
      >
        <Text style={styles.resultTitle}>{item.title}</Text>
        <View style={styles.resultMeta}>
          {item.sourceName && (
            <Text style={styles.resultSource}>{item.sourceName}</Text>
          )}
          {item.publishedAt && (
            <Text style={styles.resultDate}>
              {formatDate(item.publishedAt)}
            </Text>
          )}
        </View>
        {item.summary && (
          <Text style={styles.resultSummary} numberOfLines={2}>
            {item.summary.slice(0, 150)}
          </Text>
        )}
      </Pressable>
    ),
    [router],
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.searchBar}>
        <Ionicons
          name="search-outline"
          size={18}
          color={colors.muted}
          style={styles.searchIcon}
        />
        <TextInput
          style={styles.searchInput}
          placeholder="Search articles..."
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={handleSearch}
          returnKeyType="search"
          autoCorrect={false}
          autoFocus
        />
        {loading && <ActivityIndicator size="small" color={colors.accent} />}
      </View>

      <FlatList
        data={results}
        renderItem={renderItem}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          searched && !loading ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No results found.</Text>
            </View>
          ) : undefined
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
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    margin: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchIcon: {
    marginRight: spacing.sm,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 16,
    paddingVertical: spacing.sm,
  },
  list: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.lg,
  },
  resultCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  resultTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 20,
    marginBottom: spacing.xs,
  },
  resultMeta: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  resultSource: {
    color: colors.accent,
    fontSize: 12,
  },
  resultDate: {
    color: colors.muted,
    fontSize: 12,
  },
  resultSummary: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  emptyContainer: {
    alignItems: "center",
    paddingTop: spacing.xl,
  },
  emptyText: {
    color: colors.muted,
    textAlign: "center",
    fontSize: 15,
  },
});
