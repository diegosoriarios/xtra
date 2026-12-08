import { useQueryClient } from "@tanstack/react-query";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ConnectionForm } from "../../components/ConnectionForm";
import { clearQueue, flushEvents, queueCount } from "../../lib/eventQueue";
import { useProfileQuery } from "../../lib/queries";
import { useApiClient, useSettings } from "../../lib/settings";
import { colors, spacing } from "../../theme";

export default function SettingsScreen() {
  const { settings, save, clear } = useSettings();
  const profile = useProfileQuery();
  const client = useApiClient();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [queued, setQueued] = useState(0);
  const [syncing, setSyncing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void queueCount().then((count) => {
        if (active) setQueued(count);
      });
      return () => {
        active = false;
      };
    }, []),
  );

  async function syncNow() {
    setSyncing(true);
    try {
      const result = await flushEvents(client);
      setQueued(result.remaining);
      await queryClient.invalidateQueries();
    } finally {
      setSyncing(false);
    }
  }

  if (!settings) return null;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.section}>Connection</Text>
      <ConnectionForm
        initialBaseUrl={settings.baseUrl}
        initialToken={settings.token}
        saveLabel="Save changes"
        onSave={async (next) => {
          await save(next);
          await queryClient.invalidateQueries();
        }}
      />

      <View style={styles.card}>
        <Text style={styles.section}>Profile</Text>
        {profile.isLoading ? (
          <ActivityIndicator color={colors.accent} />
        ) : profile.data ? (
          <Text style={styles.profile}>
            {profile.data.hasVector
              ? `${profile.data.dims}-dim taste vector`
              : "No taste signal yet"}
            {" · "}
            {profile.data.eventCount} events
            {" · "}
            {profile.data.contributors} contributors
          </Text>
        ) : (
          <Text style={styles.profile}>Profile unavailable.</Text>
        )}
      </View>

      {queued > 0 ? (
        <View style={styles.card}>
          <Text style={styles.section}>Offline</Text>
          <Text style={styles.profile}>
            {queued} event{queued === 1 ? "" : "s"} waiting to sync.
          </Text>
          <Pressable
            style={[styles.sync, syncing && styles.syncDisabled]}
            onPress={() => void syncNow()}
            disabled={syncing}
          >
            <Text style={styles.syncText}>
              {syncing ? "Syncing…" : "Sync now"}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <Pressable
        style={styles.disconnect}
        onPress={() => {
          void (async () => {
            await clearQueue();
            await clear();
            queryClient.clear();
            router.replace("/connect");
          })();
        }}
      >
        <Text style={styles.disconnectText}>Disconnect</Text>
      </Pressable>

      <Text style={styles.note}>
        The app is a client for the Xtra server running on your computer. It
        stores the server token in the device secure store.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xl * 2,
  },
  section: {
    color: colors.muted,
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  profile: {
    color: colors.text,
    fontSize: 14,
  },
  sync: {
    backgroundColor: colors.cardAlt,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: spacing.sm,
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: spacing.lg,
  },
  syncDisabled: {
    opacity: 0.6,
  },
  syncText: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: "600",
  },
  disconnect: {
    borderColor: colors.dislike,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  disconnectText: {
    color: colors.dislike,
    fontWeight: "600",
    fontSize: 15,
  },
  note: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
});
