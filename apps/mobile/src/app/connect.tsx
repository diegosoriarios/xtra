import { Redirect } from "expo-router";
import { ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ConnectionForm } from "../components/ConnectionForm";
import { LoadingScreen } from "../components/LoadingScreen";
import { useSettings } from "../lib/settings";
import { colors, spacing } from "../theme";

export default function ConnectScreen() {
  const { ready, settings, save } = useSettings();

  if (!ready) return <LoadingScreen />;
  if (settings) return <Redirect href="/" />;

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Xtra</Text>
        <Text style={styles.subtitle}>Connect to your local engine</Text>

        <ConnectionForm
          saveLabel="Connect"
          onSave={async (next) => {
            await save(next);
          }}
        />

        <Text style={styles.hint}>
          On your computer: run `pnpm pair` and scan the QR, or enter the server
          URL manually. See the README for LAN setup.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
  },
  title: {
    color: colors.text,
    fontSize: 40,
    fontWeight: "700",
    letterSpacing: -1,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 15,
    marginTop: spacing.xs,
    marginBottom: spacing.xl,
  },
  hint: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: spacing.xl,
  },
});
