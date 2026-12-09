import { useQuery } from "@tanstack/react-query";
import { Redirect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LoadingScreen } from "../components/LoadingScreen";
import { useApiClient, useSettings } from "../lib/settings";
import { colors, spacing } from "../theme";

interface CatalogCategory {
  name: string;
  feeds: Array<{ name: string; type: string; url: string }>;
}

export default function OnboardingScreen() {
  const router = useRouter();
  const client = useApiClient();
  const { ready, settings } = useSettings();
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(
    new Set(),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const catalogQuery = useQuery({
    queryKey: ["catalog"],
    queryFn: () => client.getCatalog(),
  });

  const handleToggleCategory = useCallback((categoryName: string) => {
    setSelectedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(categoryName)) {
        next.delete(categoryName);
      } else {
        next.add(categoryName);
      }
      return next;
    });
  }, []);

  const handleSubmit = useCallback(async () => {
    if (selectedCategories.size === 0) return;

    setSubmitting(true);
    setError(null);

    try {
      await client.completeOnboarding({
        selectedCategories: Array.from(selectedCategories),
      });
      router.replace("/(main)");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  }, [selectedCategories, client, router]);

  if (!ready) return <LoadingScreen />;
  if (!settings) return <Redirect href="/connect" />;

  if (catalogQuery.isLoading) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  const categories = catalogQuery.data ?? [];

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Welcome to Xtra</Text>
        <Text style={styles.subtitle}>
          Select categories that interest you. We'll auto-subscribe you to
          relevant sources and personalize your feed.
        </Text>

        {error && <Text style={styles.error}>{error}</Text>}

        <View style={styles.categories}>
          {categories.map((category: CatalogCategory) => {
            const isSelected = selectedCategories.has(category.name);
            return (
              <Pressable
                key={category.name}
                style={[styles.categoryCard, isSelected && styles.categorySelected]}
                onPress={() => handleToggleCategory(category.name)}
              >
                <Text style={styles.categoryName}>{category.name}</Text>
                <Text style={styles.categoryCount}>
                  {category.feeds.length} sources
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.footer}>
          <Text style={styles.selectedCount}>
            Selected {selectedCategories.size}{" "}
            {selectedCategories.size === 1 ? "category" : "categories"}
          </Text>
          <Pressable
            style={[
              styles.submitButton,
              (selectedCategories.size === 0 || submitting) &&
                styles.submitButtonDisabled,
            ]}
            onPress={handleSubmit}
            disabled={selectedCategories.size === 0 || submitting}
          >
            <Text style={styles.submitButtonText}>
              {submitting ? "Setting up..." : "Get Started"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
  },
  title: {
    color: colors.text,
    fontSize: 32,
    fontWeight: "700",
    letterSpacing: -0.5,
    marginBottom: spacing.sm,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
  error: {
    color: colors.dislike,
    fontSize: 14,
    marginBottom: spacing.md,
  },
  categories: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  categoryCard: {
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
    width: "48%",
    minWidth: 140,
  },
  categorySelected: {
    borderColor: colors.accent,
    backgroundColor: "rgba(110, 168, 254, 0.1)",
  },
  categoryName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "600",
    marginBottom: spacing.xs,
  },
  categoryCount: {
    color: colors.muted,
    fontSize: 13,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  selectedCount: {
    color: colors.muted,
    fontSize: 14,
    flex: 1,
  },
  submitButton: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: colors.bg,
    fontSize: 16,
    fontWeight: "600",
  },
});
