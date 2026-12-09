import { Ionicons } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import type { Explanation, ItemDetail } from "../../lib/api";
import {
  type FeedbackType,
  useExplanationQuery,
  useFeedbackMutation,
  useItemQuery,
  useReaderContentQuery,
} from "../../lib/queries";
import { useReaderTracking } from "../../lib/tracking";
import { colors, spacing } from "../../theme";

const READER_CSS = `
  :root {
    color-scheme: dark;
  }
  body {
    font-family: -apple-system, 'Georgia', serif;
    font-size: 17px;
    line-height: 1.7;
    color: ${colors.text};
    background: ${colors.card};
    padding: ${spacing.lg}px;
    margin: 0;
    max-width: 100%;
    word-wrap: break-word;
    overflow-wrap: break-word;
  }
  h1, h2, h3, h4, h5, h6 {
    font-family: -apple-system, system-ui, sans-serif;
    margin: 1.2em 0 0.4em;
    line-height: 1.3;
  }
  h1 { font-size: 1.5em; }
  h2 { font-size: 1.3em; }
  h3 { font-size: 1.15em; }
  p { margin: 0 0 1em; }
  a { color: ${colors.accent}; }
  img { max-width: 100%; height: auto; border-radius: 8px; margin: 0.8em 0; }
  pre {
    background: ${colors.bg};
    border: 1px solid ${colors.border};
    border-radius: 8px;
    padding: 12px;
    overflow-x: auto;
    font-size: 0.9em;
  }
  code { font-family: 'SF Mono', Monaco, Consolas, monospace; font-size: 0.9em; }
  blockquote {
    border-left: 3px solid ${colors.accent};
    margin: 1em 0;
    padding: 0.4em 1em;
    color: ${colors.muted};
  }
  ul, ol { padding-left: 1.5em; margin: 0.8em 0; }
  li { margin: 0.2em 0; }
  table { border-collapse: collapse; width: 100%; margin: 1em 0; }
  th, td { border: 1px solid ${colors.border}; padding: 8px 12px; text-align: left; }
  th { background: ${colors.bg}; }
`;

export default function ReaderScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const itemId = Number(params.id);
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const itemQuery = useItemQuery(itemId);
  const readerContentQuery = useReaderContentQuery(itemId);
  const explanationQuery = useExplanationQuery(itemId);
  const feedback = useFeedbackMutation();

  const [showWhy, setShowWhy] = useState(false);
  const [localFeedback, setLocalFeedback] = useState({
    liked: false,
    disliked: false,
    saved: false,
  });

  useReaderTracking(Number.isInteger(itemId) ? itemId : null);

  const item = itemQuery.data;
  const readerContent = readerContentQuery.data;

  const hasReaderContent = Boolean(readerContent?.contentHtml);

  const htmlContent = useMemo(() => {
    if (!readerContent?.contentHtml) return null;
    const baseUrl = item?.url ?? "";
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
  <base href="${baseUrl}">
  <style>${READER_CSS}</style>
</head>
<body>${readerContent.contentHtml}</body>
</html>`;
  }, [readerContent, item]);

  function act(type: FeedbackType) {
    if (!Number.isInteger(itemId)) return;
    setLocalFeedback((prev) => {
      if (type === "like") return { ...prev, liked: true, disliked: false };
      if (type === "dislike") return { ...prev, liked: false, disliked: true };
      return { ...prev, saved: true };
    });
    feedback.mutate({ itemId, type });
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={styles.iconButton}
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {item?.title ?? "Article"}
        </Text>
        <Pressable
          onPress={() => setShowWhy((value) => !value)}
          hitSlop={12}
          style={styles.whyButton}
        >
          <Text style={styles.whyText}>{showWhy ? "Hide why" : "Why"}</Text>
        </Pressable>
        {item ? (
          <Pressable
            onPress={() => void Linking.openURL(item.url).catch(() => {})}
            hitSlop={12}
            style={styles.iconButton}
          >
            <Ionicons name="open-outline" size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>

      {showWhy && (
        <WhyPanel
          loading={explanationQuery.isLoading}
          failed={explanationQuery.isError}
          explanation={explanationQuery.data}
        />
      )}

      <View style={styles.body}>
        {itemQuery.isLoading ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : itemQuery.isError || !item ? (
          <View style={styles.center}>
            <Text style={styles.error}>Could not load this item.</Text>
            <Pressable style={styles.openButton} onPress={() => router.back()}>
              <Text style={styles.openText}>Back to feed</Text>
            </Pressable>
          </View>
        ) : hasReaderContent && htmlContent ? (
          <WebView
            source={{ html: htmlContent, baseUrl: item.url }}
            style={styles.webview}
            startInLoadingState
            setSupportMultipleWindows={false}
            renderLoading={() => (
              <View style={styles.loading}>
                <ActivityIndicator color={colors.accent} />
              </View>
            )}
            onShouldStartLoadWithRequest={(request) => {
              if (request.url === "about:blank") return true;
              void Linking.openURL(request.url).catch(() => {});
              return false;
            }}
          />
        ) : (
          <ReaderFallback
            item={item}
            loading={readerContentQuery.isLoading}
            onOpen={() => void Linking.openURL(item.url).catch(() => {})}
          />
        )}
      </View>

      {item ? (
        <View
          style={[
            styles.actions,
            { paddingBottom: insets.bottom + spacing.sm },
          ]}
        >
          <Action
            label="Like"
            active={localFeedback.liked}
            activeColor={colors.like}
            onPress={() => act("like")}
          />
          <Action
            label="Save"
            active={localFeedback.saved}
            activeColor={colors.save}
            onPress={() => act("save")}
          />
          <Action
            label="Dislike"
            active={localFeedback.disliked}
            activeColor={colors.dislike}
            onPress={() => act("dislike")}
          />
        </View>
      ) : null}
    </View>
  );
}

function WhyPanel({
  loading,
  failed,
  explanation,
}: {
  loading: boolean;
  failed: boolean;
  explanation: Explanation | undefined;
}) {
  return (
    <View style={styles.whyPanel}>
      {loading ? (
        <ActivityIndicator color={colors.accent} />
      ) : failed || !explanation ? (
        <Text style={styles.whyMuted}>Explanation unavailable.</Text>
      ) : (
        <>
          {explanation.profileSimilarity !== null ? (
            <Text style={styles.whyLine}>
              Match with your taste profile:{" "}
              {explanation.profileSimilarity.toFixed(2)}
            </Text>
          ) : null}
          {explanation.sourceAffinity !== null ? (
            <Text style={styles.whyLine}>
              Source affinity: {explanation.sourceAffinity.toFixed(2)}
            </Text>
          ) : null}
          {explanation.freshnessScore !== null ? (
            <Text style={styles.whyLine}>
              Freshness: {explanation.freshnessScore.toFixed(2)}
              {explanation.freshnessAgeDays !== null
                ? ` (${Math.round(explanation.freshnessAgeDays)} days old)`
                : ""}
            </Text>
          ) : null}
          {explanation.explorationReason ? (
            <View style={styles.explorationBadge}>
              <Text style={styles.explorationText}>
                Discovery: {explanation.explorationReason}
              </Text>
            </View>
          ) : null}
          {explanation.similarLiked.length > 0 ? (
            <View style={styles.whyList}>
              <Text style={styles.whyMuted}>Because you liked:</Text>
              {explanation.similarLiked.map((similar) => (
                <Text key={similar.id} style={styles.whyItem}>
                  • {similar.title} ({similar.similarity.toFixed(2)})
                </Text>
              ))}
            </View>
          ) : (
            <Text style={styles.whyMuted}>
              No liked items to compare yet — currently ranked by recency.
            </Text>
          )}
        </>
      )}
    </View>
  );
}

function ReaderFallback({
  item,
  loading,
  onOpen,
}: {
  item: ItemDetail;
  loading: boolean;
  onOpen: () => void;
}) {
  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  const text =
    item.summary ?? item.content ?? "This page cannot be shown in reader mode.";
  return (
    <ScrollView contentContainerStyle={styles.fallback}>
      <Text style={styles.fallbackTitle}>{item.title}</Text>
      {item.author ? (
        <Text style={styles.fallbackAuthor}>{item.author}</Text>
      ) : null}
      <Text style={styles.fallbackText}>{text}</Text>
      <Pressable style={styles.openButton} onPress={onOpen}>
        <Text style={styles.openText}>Open in browser</Text>
      </Pressable>
    </ScrollView>
  );
}

function Action({
  label,
  active,
  activeColor,
  onPress,
}: {
  label: string;
  active: boolean;
  activeColor: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[styles.action, active && { borderColor: activeColor }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[styles.actionText, active && { color: activeColor }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconButton: {
    padding: spacing.xs,
  },
  title: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    fontWeight: "600",
  },
  whyButton: {
    paddingHorizontal: spacing.sm,
  },
  whyText: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: "600",
  },
  whyPanel: {
    backgroundColor: colors.card,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.xs,
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  whyLine: {
    color: colors.text,
    fontSize: 14,
  },
  whyMuted: {
    color: colors.muted,
    fontSize: 13,
  },
  whyList: {
    gap: spacing.xs,
  },
  whyItem: {
    color: colors.text,
    fontSize: 13,
  },
  explorationBadge: {
    backgroundColor: "rgba(251, 191, 36, 0.1)",
    borderRadius: 6,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  explorationText: {
    color: colors.save,
    fontSize: 13,
    fontWeight: "500",
  },
  body: {
    flex: 1,
    backgroundColor: colors.card,
  },
  webview: {
    flex: 1,
  },
  loading: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
  },
  error: {
    color: colors.dislike,
    fontSize: 15,
  },
  fallback: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  fallbackTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "600",
    lineHeight: 24,
  },
  fallbackAuthor: {
    color: colors.muted,
    fontSize: 14,
  },
  fallbackText: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 23,
  },
  openButton: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    alignSelf: "flex-start",
    marginTop: spacing.md,
  },
  openText: {
    color: colors.bg,
    fontWeight: "700",
    fontSize: 14,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    backgroundColor: colors.card,
  },
  action: {
    flex: 1,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  actionText: {
    color: colors.muted,
    fontSize: 13,
  },
});
