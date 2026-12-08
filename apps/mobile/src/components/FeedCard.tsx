import { Pressable, StyleSheet, Text, View } from "react-native";
import type { FeedItem } from "../lib/api";
import { formatDate } from "../lib/format";
import type { FeedbackType } from "../lib/queries";
import { colors, spacing } from "../theme";

interface FeedCardProps {
  item: FeedItem;
  pending: boolean;
  onOpen: (item: FeedItem) => void;
  onFeedback: (type: FeedbackType) => void;
}

interface ActionProps {
  label: string;
  active: boolean;
  activeColor: string;
  disabled: boolean;
  onPress: () => void;
}

function Action({
  label,
  active,
  activeColor,
  disabled,
  onPress,
}: ActionProps) {
  return (
    <Pressable
      style={[
        styles.action,
        active && { borderColor: activeColor },
        disabled && styles.actionDisabled,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[styles.actionText, active && { color: activeColor }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function FeedCard({ item, pending, onOpen, onFeedback }: FeedCardProps) {
  return (
    <View style={styles.card}>
      <Pressable onPress={() => onOpen(item)}>
        <Text style={styles.title} numberOfLines={3}>
          {item.title}
        </Text>
      </Pressable>

      <View style={styles.meta}>
        {item.sourceName ? (
          <Text style={styles.metaText}>{item.sourceName}</Text>
        ) : null}
        {item.publishedAt ? (
          <Text style={styles.metaText}>{formatDate(item.publishedAt)}</Text>
        ) : null}
        {item.exploration ? <Text style={styles.explore}>explore</Text> : null}
        <Text style={styles.score}>{item.score.toFixed(2)}</Text>
      </View>

      <View style={styles.actions}>
        <Action
          label="Like"
          active={item.feedback.liked}
          activeColor={colors.like}
          disabled={pending}
          onPress={() => onFeedback("like")}
        />
        <Action
          label="Save"
          active={item.feedback.saved}
          activeColor={colors.save}
          disabled={pending}
          onPress={() => onFeedback("save")}
        />
        <Action
          label="Dislike"
          active={item.feedback.disliked}
          activeColor={colors.dislike}
          disabled={pending}
          onPress={() => onFeedback("dislike")}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
    fontSize: 17,
    fontWeight: "600",
    lineHeight: 23,
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  metaText: {
    color: colors.muted,
    fontSize: 12,
  },
  explore: {
    color: colors.save,
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    borderColor: colors.save,
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  score: {
    marginLeft: "auto",
    color: colors.muted,
    fontSize: 12,
    fontVariant: ["tabular-nums"],
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  action: {
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  actionDisabled: {
    opacity: 0.5,
  },
  actionText: {
    color: colors.muted,
    fontSize: 13,
  },
});
