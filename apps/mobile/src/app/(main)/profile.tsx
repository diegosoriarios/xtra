import { useQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { CategoryEngagement, SourceAffinity, EventBreakdown } from "@xtra/contracts";
import { LoadingScreen } from "../../components/LoadingScreen";
import { useApiClient, useSettings } from "../../lib/settings";
import { colors, spacing } from "../../theme";

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const client = useApiClient();
  const { settings } = useSettings();
  const [resetting, setResetting] = useState(false);

  const profileQuery = useQuery({
    queryKey: ["profile-detailed", settings?.baseUrl],
    queryFn: () => client.getDetailedProfile(),
    enabled: Boolean(settings),
  });

  const handleReset = useCallback(async () => {
    Alert.alert(
      "Reset Profile",
      "This will clear all your interactions and recompute your taste vector. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: async () => {
            setResetting(true);
            try {
              await client.resetProfile();
              await profileQuery.refetch();
            } catch {
              Alert.alert("Error", "Failed to reset profile");
            } finally {
              setResetting(false);
            }
          },
        },
      ],
    );
  }, [client, profileQuery]);

  if (!settings) return <LoadingScreen />;

  if (profileQuery.isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  const profile = profileQuery.data;
  if (!profile) {
    return (
      <View style={styles.error}>
        <Text style={styles.errorText}>Failed to load profile</Text>
      </View>
    );
  }

  const hasEngagement = profile.eventCount > 0;

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top }]}
      contentContainerStyle={styles.content}
    >
      <Text style={styles.title}>Your Taste Profile</Text>

      {/* Stats Overview */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{profile.eventCount}</Text>
          <Text style={styles.statLabel}>Interactions</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{profile.contributors}</Text>
          <Text style={styles.statLabel}>Items</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>
            {profile.hasVector ? "✓" : "—"}
          </Text>
          <Text style={styles.statLabel}>Active</Text>
        </View>
      </View>

      {!hasEngagement ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>
            No interactions yet. Like, save, or engage with content to build your taste profile.
          </Text>
        </View>
      ) : (
        <>
          {/* Category Engagement */}
          {profile.categoryEngagement.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Category Engagement</Text>
              <Text style={styles.sectionDescription}>
                Which content categories you engage with most
              </Text>
              {profile.categoryEngagement.map((cat: CategoryEngagement) => {
                const maxScore = profile.categoryEngagement[0]?.score ?? 1;
                const percentage = Math.max(0, (cat.score / maxScore) * 100);
                const isPositive = cat.score > 0;
                return (
                  <View key={cat.category} style={styles.categoryItem}>
                    <View style={styles.categoryHeader}>
                      <Text style={styles.categoryName}>{cat.category}</Text>
                      <Text style={styles.categoryStats}>
                        {cat.itemCount} items · {cat.score.toFixed(1)}
                      </Text>
                    </View>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: `${percentage}%`,
                            backgroundColor: isPositive
                              ? colors.accent
                              : colors.dislike,
                          },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Source Affinities */}
          {profile.sourceAffinities.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Source Affinities</Text>
              <Text style={styles.sectionDescription}>
                Your affinity for each source
              </Text>
              {profile.sourceAffinities.slice(0, 10).map((source: SourceAffinity) => {
                const isPositive = source.affinity > 0;
                return (
                  <View key={source.sourceId} style={styles.sourceItem}>
                    <View style={styles.sourceInfo}>
                      <Text style={styles.sourceName}>{source.sourceName}</Text>
                      <Text style={styles.sourceEventCount}>
                        {source.eventCount} interactions
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.affinityBadge,
                        {
                          backgroundColor: isPositive
                            ? "rgba(74, 222, 128, 0.15)"
                            : "rgba(248, 113, 113, 0.15)",
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.affinityText,
                          { color: isPositive ? colors.like : colors.dislike },
                        ]}
                      >
                        {isPositive ? "+" : ""}
                        {source.affinity.toFixed(2)}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Event Breakdown */}
          {profile.eventBreakdown.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Interaction Breakdown</Text>
              <Text style={styles.sectionDescription}>
                How you've engaged with content
              </Text>
              {profile.eventBreakdown.map((event: EventBreakdown) => {
                const percentage = (event.count / profile.eventCount) * 100;
                return (
                  <View key={event.type} style={styles.eventItem}>
                    <View style={styles.eventHeader}>
                      <Text style={styles.eventType}>{event.type}</Text>
                      <Text style={styles.eventCount}>
                        {event.count} ({percentage.toFixed(0)}%)
                      </Text>
                    </View>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: `${percentage}%`,
                            backgroundColor: colors.save,
                          },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </>
      )}

      {/* Reset Profile */}
      <View style={styles.resetSection}>
        <Text style={styles.sectionTitle}>Profile Management</Text>
        <Text style={styles.sectionDescription}>
          Reset your profile to start fresh
        </Text>
        <Pressable
          style={[styles.resetButton, (!hasEngagement || resetting) && styles.resetButtonDisabled]}
          onPress={handleReset}
          disabled={!hasEngagement || resetting}
        >
          <Text style={styles.resetButtonText}>
            {resetting ? "Resetting..." : "Reset Profile"}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg,
  },
  error: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg,
  },
  errorText: {
    color: colors.dislike,
    fontSize: 16,
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "700",
    marginBottom: spacing.lg,
  },
  statsRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  statValue: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "700",
    marginBottom: spacing.xs,
  },
  statLabel: {
    color: colors.muted,
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  emptyState: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.xl,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyText: {
    color: colors.muted,
    fontSize: 15,
    textAlign: "center",
    lineHeight: 22,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "600",
    marginBottom: spacing.xs,
  },
  sectionDescription: {
    color: colors.muted,
    fontSize: 13,
    marginBottom: spacing.md,
  },
  categoryItem: {
    backgroundColor: colors.card,
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  categoryHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  categoryName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "600",
  },
  categoryStats: {
    color: colors.muted,
    fontSize: 12,
  },
  barTrack: {
    width: "100%",
    height: 6,
    backgroundColor: colors.cardAlt,
    borderRadius: 3,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 3,
  },
  sourceItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colors.card,
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sourceInfo: {
    flex: 1,
  },
  sourceName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 2,
  },
  sourceEventCount: {
    color: colors.muted,
    fontSize: 12,
  },
  affinityBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 12,
  },
  affinityText: {
    fontSize: 13,
    fontWeight: "600",
  },
  eventItem: {
    backgroundColor: colors.card,
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  eventHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  eventType: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  eventCount: {
    color: colors.muted,
    fontSize: 12,
  },
  resetSection: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  resetButton: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: colors.dislike,
    borderRadius: 8,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  resetButtonDisabled: {
    opacity: 0.5,
  },
  resetButtonText: {
    color: colors.dislike,
    fontSize: 15,
    fontWeight: "600",
  },
});
