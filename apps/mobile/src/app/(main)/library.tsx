import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { formatDate } from "../../lib/format";
import { useHistoryQuery, useSavedQuery } from "../../lib/queries";
import { colors, spacing } from "../../theme";

type Mode = "saved" | "recent";

export default function LibraryScreen() {
  const [mode, setMode] = useState<Mode>("saved");
  const saved = useSavedQuery();
  const history = useHistoryQuery();
  const router = useRouter();

  const active = mode === "saved" ? saved : history;
  const items = active.data ?? [];
  const atLabel = mode === "saved" ? "saved" : "opened";

  return (
    <View style={styles.screen}>
      <View style={styles.segment}>
        <Segment
          label="Saved"
          count={saved.data?.length}
          active={mode === "saved"}
          onPress={() => setMode("saved")}
        />
        <Segment
          label="Recent"
          count={history.data?.length}
          active={mode === "recent"}
          onPress={() => setMode("recent")}
        />
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() =>
              router.push({
                pathname: "/item/[id]",
                params: { id: String(item.id) },
              })
            }
          >
            <Text style={styles.title} numberOfLines={2}>
              {item.title}
            </Text>
            <View style={styles.meta}>
              {item.sourceName ? (
                <Text style={styles.metaText}>{item.sourceName}</Text>
              ) : null}
              {item.publishedAt ? (
                <Text style={styles.metaText}>
                  {formatDate(item.publishedAt)}
                </Text>
              ) : null}
              <Text style={styles.metaText}>
                {atLabel} {formatDate(item.at)}
              </Text>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          active.isLoading ? (
            <ActivityIndicator color={colors.accent} style={styles.loading} />
          ) : (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>
                {mode === "saved"
                  ? "Nothing saved yet — tap Save on an item."
                  : "Nothing opened yet."}
              </Text>
            </View>
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={active.isRefetching}
            onRefresh={() => {
              void active.refetch();
            }}
            tintColor={colors.muted}
          />
        }
      />
    </View>
  );
}

function Segment({
  label,
  count,
  active,
  onPress,
}: {
  label: string;
  count: number | undefined;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[styles.segmentButton, active && styles.segmentActive]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
        {label}
        {count !== undefined ? ` ${count}` : ""}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  segment: {
    flexDirection: "row",
    gap: spacing.sm,
    padding: spacing.lg,
  },
  segmentButton: {
    flex: 1,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  segmentActive: {
    backgroundColor: colors.cardAlt,
    borderColor: colors.accent,
  },
  segmentText: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: "600",
  },
  segmentTextActive: {
    color: colors.text,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl * 2,
    gap: spacing.sm,
  },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "600",
    lineHeight: 22,
  },
  meta: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  metaText: {
    color: colors.muted,
    fontSize: 12,
  },
  loading: {
    paddingVertical: spacing.xl,
  },
  empty: {
    paddingVertical: spacing.xl * 2,
    alignItems: "center",
  },
  emptyText: {
    color: colors.muted,
    fontSize: 14,
    textAlign: "center",
  },
});
