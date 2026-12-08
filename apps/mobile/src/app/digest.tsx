import { Ionicons } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { useDigestQuery } from "../lib/queries";
import { colors, spacing } from "../theme";

export default function DigestScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const digest = useDigestQuery();

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={styles.icon}
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Today's digest</Text>
        <Pressable
          onPress={() => void digest.refetch()}
          hitSlop={12}
          style={styles.icon}
          disabled={digest.isFetching}
        >
          <Ionicons
            name="refresh"
            size={20}
            color={digest.isFetching ? colors.muted : colors.accent}
          />
        </Pressable>
      </View>

      <View style={styles.body}>
        {digest.isLoading ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : digest.isError ? (
          <View style={styles.center}>
            <Text style={styles.error}>
              {digest.error instanceof Error
                ? digest.error.message
                : "Could not load the digest."}
            </Text>
            <Pressable
              style={styles.button}
              onPress={() => void digest.refetch()}
            >
              <Text style={styles.buttonText}>Retry</Text>
            </Pressable>
          </View>
        ) : digest.data ? (
          <WebView
            originWhitelist={["*"]}
            source={{ html: digest.data }}
            style={styles.webview}
            onShouldStartLoadWithRequest={(request) => {
              if (
                request.url.startsWith("about:") ||
                request.url.startsWith("data:")
              ) {
                return true;
              }
              void Linking.openURL(request.url).catch(() => {});
              return false;
            }}
          />
        ) : null}
      </View>
    </View>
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
  icon: {
    padding: spacing.xs,
  },
  title: {
    flex: 1,
    color: colors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  body: {
    flex: 1,
  },
  webview: {
    flex: 1,
  },
  loading: {
    marginTop: spacing.xl,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    padding: spacing.xl,
  },
  error: {
    color: colors.dislike,
    fontSize: 15,
    textAlign: "center",
  },
  button: {
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  buttonText: {
    color: colors.bg,
    fontWeight: "700",
  },
});
