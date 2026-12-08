import { Ionicons } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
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
} from "../../lib/queries";
import { useReaderTracking } from "../../lib/tracking";
import { colors, spacing } from "../../theme";

export default function ReaderScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const itemId = Number(params.id);
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const itemQuery = useItemQuery(itemId);
  const explanationQuery = useExplanationQuery(itemId);
  const feedback = useFeedbackMutation();

  const [showWhy, setShowWhy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [localFeedback, setLocalFeedback] = useState({
    liked: false,
    disliked: false,
    saved: false,
  });

  useReaderTracking(Number.isInteger(itemId) ? itemId : null);

  const item = itemQuery.data;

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
        ) : failed ? (
          <ReaderFallback
            item={item}
            onOpen={() => void Linking.openURL(item.url).catch(() => {})}
          />
        ) : (
          <WebView
            source={{ uri: item.url }}
            style={styles.webview}
            startInLoadingState
            setSupportMultipleWindows={false}
            renderLoading={() => (
              <View style={styles.loading}>
                <ActivityIndicator color={colors.accent} />
              </View>
            )}
            onError={() => setFailed(true)}
            onHttpError={() => setFailed(true)}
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
  onOpen,
}: {
  item: ItemDetail;
  onOpen: () => void;
}) {
  const text =
    item.summary ?? item.content ?? "This page cannot be shown here.";
  return (
    <ScrollView contentContainerStyle={styles.fallback}>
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
    gap: spacing.lg,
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
