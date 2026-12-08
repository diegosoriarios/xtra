import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import type { CatalogFeed, SourceRow, SourceType } from "../../lib/api";
import {
  useAddSourceMutation,
  useCatalogQuery,
  useRefreshMutation,
  useRemoveSourceMutation,
  useSetSourceActiveMutation,
  useSourcesQuery,
  useValidateSourceMutation,
} from "../../lib/queries";
import { colors, spacing } from "../../theme";

const TYPE_LABELS: Record<SourceType, string> = {
  rss: "RSS",
  arxiv: "arXiv",
  hackernews: "Hacker News",
  "markdown-index": "Markdown index",
  youtube: "YouTube",
};

const TYPE_OPTIONS: SourceType[] = [
  "rss",
  "arxiv",
  "youtube",
  "markdown-index",
  "hackernews",
];

type Status = { tone: "info" | "ok" | "error"; text: string } | null;

export default function SourcesScreen() {
  const sources = useSourcesQuery();
  const catalog = useCatalogQuery();
  const add = useAddSourceMutation();
  const toggle = useSetSourceActiveMutation();
  const remove = useRemoveSourceMutation();
  const validate = useValidateSourceMutation();
  const refresh = useRefreshMutation();

  const [name, setName] = useState("");
  const [type, setType] = useState<SourceType>("rss");
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState<Status>(null);

  const canSubmit = name.trim().length > 0 && url.trim().length > 0;

  async function onValidate() {
    if (!canSubmit) return;
    setStatus(null);
    try {
      const result = await validate.mutateAsync({ url, type });
      setStatus(
        result.ok
          ? {
              tone: "ok",
              text: `Valid feed${result.sampleTitle ? `: ${result.sampleTitle}` : ""}`,
            }
          : { tone: "error", text: result.error ?? "Could not validate feed" },
      );
    } catch (error) {
      setStatus({ tone: "error", text: message(error) });
    }
  }

  async function onAdd() {
    if (!canSubmit) {
      setStatus({ tone: "error", text: "Name and URL are required." });
      return;
    }
    setStatus(null);
    try {
      const source = await add.mutateAsync({
        name: name.trim(),
        type,
        url: url.trim(),
      });
      setName("");
      setUrl("");
      setStatus({
        tone: "ok",
        text: `Added "${source.name}". Pull to refresh the feed for new items.`,
      });
    } catch (error) {
      setStatus({ tone: "error", text: message(error) });
    }
  }

  async function onRefresh() {
    setStatus(null);
    try {
      const result = await refresh.mutateAsync();
      setStatus({
        tone: "ok",
        text: `Fetched ${result.fetched}, added ${result.inserted}, embedded ${result.embedded}${
          result.itemErrorCount > 0
            ? `, ${result.itemErrorCount} item errors`
            : ""
        }.`,
      });
    } catch (error) {
      setStatus({ tone: "error", text: message(error) });
    }
  }

  function confirmRemove(source: SourceRow) {
    Alert.alert(
      "Remove source",
      `Remove "${source.name}"? Its items stay in the feed but are detached.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            remove.mutate(source.id, {
              onError: (error) =>
                setStatus({ tone: "error", text: message(error) }),
            });
          },
        },
      ],
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Refresh</Text>
        <Text style={styles.sectionMeta}>
          {sources.data?.length ?? 0} sources
        </Text>
      </View>
      <Pressable
        style={[styles.primary, refresh.isPending && styles.disabled]}
        onPress={() => void onRefresh()}
        disabled={refresh.isPending}
      >
        {refresh.isPending ? (
          <ActivityIndicator color={colors.bg} />
        ) : (
          <Text style={styles.primaryText}>Fetch & embed now</Text>
        )}
      </Pressable>

      {status ? (
        <Text
          style={[
            styles.status,
            status.tone === "ok" && styles.statusOk,
            status.tone === "error" && styles.statusError,
          ]}
        >
          {status.text}
        </Text>
      ) : null}

      <Text style={styles.sectionTitle}>Your sources</Text>
      {sources.isLoading ? (
        <ActivityIndicator color={colors.accent} style={styles.loading} />
      ) : sources.data && sources.data.length > 0 ? (
        <View style={styles.list}>
          {sources.data.map((source) => (
            <View key={source.id} style={styles.sourceRow}>
              <View style={styles.sourceInfo}>
                <View style={styles.sourceTitleRow}>
                  <Text style={styles.sourceName} numberOfLines={1}>
                    {source.name}
                  </Text>
                  <TypeBadge type={source.type} />
                </View>
                <Text style={styles.sourceUrl} numberOfLines={1}>
                  {source.url}
                </Text>
                <Text style={styles.metaText}>{source.itemCount} items</Text>
              </View>
              <View style={styles.sourceActions}>
                <Switch
                  value={source.active}
                  onValueChange={(active) =>
                    toggle.mutate(
                      { id: source.id, active },
                      {
                        onError: (error) =>
                          setStatus({ tone: "error", text: message(error) }),
                      },
                    )
                  }
                  disabled={
                    toggle.isPending && toggle.variables?.id === source.id
                  }
                  trackColor={{ false: colors.border, true: colors.accent }}
                  thumbColor={colors.text}
                />
                <Pressable
                  onPress={() => confirmRemove(source)}
                  disabled={remove.isPending && remove.variables === source.id}
                  hitSlop={6}
                >
                  <Text style={styles.remove}>Remove</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.muted}>No sources yet.</Text>
      )}

      <Text style={styles.sectionTitle}>Add a feed</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="Name"
        placeholderTextColor={colors.muted}
      />
      <View style={styles.chips}>
        {TYPE_OPTIONS.map((option) => (
          <Chip
            key={option}
            label={TYPE_LABELS[option]}
            active={option === type}
            onPress={() => setType(option)}
          />
        ))}
      </View>
      <TextInput
        style={styles.input}
        value={url}
        onChangeText={setUrl}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder="https://example.com/feed.xml"
        placeholderTextColor={colors.muted}
      />
      {type === "youtube" ? (
        <Text style={styles.hint}>
          Paste a channel URL, @handle, or channel_id — the feed is resolved on
          the server.
        </Text>
      ) : null}
      <View style={styles.row}>
        <Pressable
          style={[
            styles.secondary,
            (!canSubmit || validate.isPending) && styles.disabled,
          ]}
          onPress={() => void onValidate()}
          disabled={!canSubmit || validate.isPending}
        >
          {validate.isPending ? (
            <ActivityIndicator color={colors.text} />
          ) : (
            <Text style={styles.secondaryText}>Validate</Text>
          )}
        </Pressable>
        <Pressable
          style={[
            styles.primary,
            styles.flex,
            (!canSubmit || add.isPending) && styles.disabled,
          ]}
          onPress={() => void onAdd()}
          disabled={!canSubmit || add.isPending}
        >
          {add.isPending ? (
            <ActivityIndicator color={colors.bg} />
          ) : (
            <Text style={styles.primaryText}>Add feed</Text>
          )}
        </Pressable>
      </View>

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Discover</Text>
        <Text style={styles.sectionMeta}>curated feeds</Text>
      </View>
      {catalog.isLoading ? (
        <ActivityIndicator color={colors.accent} style={styles.loading} />
      ) : (
        catalog.data?.map((category) => (
          <View key={category.name} style={styles.category}>
            <Text style={styles.categoryName}>{category.name}</Text>
            {category.feeds.map((feed) => (
              <CatalogRow
                key={feed.url}
                feed={feed}
                pending={add.isPending && add.variables?.url === feed.url}
                onAdd={() =>
                  add.mutate(
                    {
                      name: feed.name,
                      type: feed.type,
                      url: feed.url,
                    },
                    {
                      onSuccess: () =>
                        setStatus({
                          tone: "ok",
                          text: `Added "${feed.name}".`,
                        }),
                      onError: (error) =>
                        setStatus({ tone: "error", text: message(error) }),
                    },
                  )
                }
              />
            ))}
          </View>
        ))
      )}
    </ScrollView>
  );
}

function CatalogRow({
  feed,
  pending,
  onAdd,
}: {
  feed: CatalogFeed;
  pending: boolean;
  onAdd: () => void;
}) {
  return (
    <View style={styles.catalogRow}>
      <View style={styles.catalogInfo}>
        <View style={styles.sourceTitleRow}>
          <Text style={styles.catalogName} numberOfLines={1}>
            {feed.name}
          </Text>
          <TypeBadge type={feed.type} />
        </View>
        {feed.note ? (
          <Text style={styles.hint} numberOfLines={2}>
            {feed.note}
          </Text>
        ) : null}
      </View>
      <Pressable
        style={[styles.addButton, (feed.added || pending) && styles.disabled]}
        onPress={onAdd}
        disabled={feed.added || pending}
      >
        <Text style={styles.addText}>
          {feed.added ? "Added" : pending ? "…" : "Add"}
        </Text>
      </Pressable>
    </View>
  );
}

function TypeBadge({ type }: { type: SourceType }) {
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{TYPE_LABELS[type]}</Text>
    </View>
  );
}

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[styles.chip, active && styles.chipActive]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xl * 2,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginTop: spacing.sm,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  sectionMeta: {
    color: colors.muted,
    fontSize: 12,
  },
  primary: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
  },
  primaryText: {
    color: colors.bg,
    fontWeight: "700",
    fontSize: 15,
  },
  secondary: {
    backgroundColor: colors.cardAlt,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
  },
  secondaryText: {
    color: colors.text,
    fontWeight: "600",
    fontSize: 15,
  },
  flex: {
    flex: 1,
  },
  row: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  disabled: {
    opacity: 0.6,
  },
  status: {
    color: colors.muted,
    fontSize: 14,
  },
  statusOk: {
    color: colors.like,
  },
  statusError: {
    color: colors.dislike,
  },
  list: {
    gap: spacing.sm,
  },
  sourceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.lg,
  },
  sourceInfo: {
    flex: 1,
    gap: 2,
  },
  sourceTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  sourceName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "600",
    flexShrink: 1,
  },
  sourceUrl: {
    color: colors.muted,
    fontSize: 12,
  },
  metaText: {
    color: colors.muted,
    fontSize: 12,
  },
  sourceActions: {
    alignItems: "flex-end",
    gap: spacing.sm,
  },
  remove: {
    color: colors.dislike,
    fontSize: 13,
  },
  badge: {
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  badgeText: {
    color: colors.muted,
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  muted: {
    color: colors.muted,
    fontSize: 14,
  },
  hint: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  loading: {
    paddingVertical: spacing.xl,
  },
  input: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    color: colors.text,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: 15,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  chip: {
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  chipActive: {
    borderColor: colors.accent,
    backgroundColor: colors.cardAlt,
  },
  chipText: {
    color: colors.muted,
    fontSize: 13,
  },
  chipTextActive: {
    color: colors.text,
  },
  category: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  categoryName: {
    color: colors.muted,
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  catalogRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  catalogInfo: {
    flex: 1,
    gap: 2,
  },
  catalogName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "500",
    flexShrink: 1,
  },
  addButton: {
    borderColor: colors.accent,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  addText: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: "600",
  },
});
