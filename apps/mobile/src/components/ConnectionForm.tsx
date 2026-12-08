import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { createClient, normalizeBaseUrl } from "../lib/api";
import { parsePairingPayload } from "../lib/pairing";
import type { Settings } from "../lib/settings";
import { colors, spacing } from "../theme";
import { QrScanner } from "./QrScanner";

interface ConnectionFormProps {
  initialBaseUrl?: string;
  initialToken?: string;
  saveLabel?: string;
  onSave: (settings: Settings) => Promise<void> | void;
}

type Status = { tone: "info" | "ok" | "error"; text: string } | null;

export function ConnectionForm({
  initialBaseUrl = "",
  initialToken = "",
  saveLabel = "Save",
  onSave,
}: ConnectionFormProps) {
  const [baseUrl, setBaseUrl] = useState(initialBaseUrl);
  const [token, setToken] = useState(initialToken);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState<"test" | "save" | null>(null);
  const [scanning, setScanning] = useState(false);

  const canSubmit = baseUrl.trim().length > 0;

  async function testConnection() {
    if (!canSubmit) return;
    setBusy("test");
    setStatus(null);
    try {
      const health = await createClient({ baseUrl, token }).health();
      setStatus({
        tone: "ok",
        text: `Connected to ${health.name ?? "xtra"} (auth ${
          health.authRequired ? "on" : "off"
        })`,
      });
    } catch (error) {
      setStatus({
        tone: "error",
        text: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    if (!canSubmit) {
      setStatus({ tone: "error", text: "Enter a server URL." });
      return;
    }
    setBusy("save");
    setStatus(null);
    try {
      await onSave({
        baseUrl: normalizeBaseUrl(baseUrl),
        token: token.trim(),
      });
      setStatus({ tone: "ok", text: "Saved." });
    } catch (error) {
      setStatus({
        tone: "error",
        text: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setBusy(null);
    }
  }

  function handleScan(data: string) {
    const payload = parsePairingPayload(data);
    setScanning(false);
    if (!payload) {
      setStatus({
        tone: "error",
        text: "That QR code is not an Xtra pairing code.",
      });
      return;
    }
    setBaseUrl(payload.baseUrl);
    setToken(payload.token);
    setStatus({
      tone: "info",
      text: "Paired details loaded. Test or save to continue.",
    });
  }

  return (
    <View style={styles.form}>
      <Text style={styles.label}>Server URL</Text>
      <TextInput
        style={styles.input}
        value={baseUrl}
        onChangeText={setBaseUrl}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder="http://192.168.1.10:3001"
        placeholderTextColor={colors.muted}
      />

      <Text style={styles.label}>Token (optional)</Text>
      <TextInput
        style={styles.input}
        value={token}
        onChangeText={setToken}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
        placeholder="Bearer token"
        placeholderTextColor={colors.muted}
      />

      <View style={styles.row}>
        <Pressable
          style={[styles.button, styles.secondary, busy && styles.disabled]}
          onPress={() => void testConnection()}
          disabled={busy !== null || !canSubmit}
        >
          {busy === "test" ? (
            <ActivityIndicator color={colors.text} />
          ) : (
            <Text style={styles.secondaryText}>Test</Text>
          )}
        </Pressable>

        <Pressable
          style={[styles.button, busy && styles.disabled]}
          onPress={() => void save()}
          disabled={busy !== null || !canSubmit}
        >
          {busy === "save" ? (
            <ActivityIndicator color={colors.bg} />
          ) : (
            <Text style={styles.buttonText}>{saveLabel}</Text>
          )}
        </Pressable>
      </View>

      <Pressable
        style={styles.scan}
        onPress={() => setScanning(true)}
        disabled={busy !== null}
      >
        <Text style={styles.scanText}>Scan pairing QR</Text>
      </Pressable>

      {status && (
        <Text
          style={[
            styles.status,
            status.tone === "error" && styles.statusError,
            status.tone === "ok" && styles.statusOk,
          ]}
        >
          {status.text}
        </Text>
      )}

      <QrScanner
        visible={scanning}
        onClose={() => setScanning(false)}
        onResult={handleScan}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.sm,
  },
  label: {
    color: colors.muted,
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginTop: spacing.sm,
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
  row: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  button: {
    flex: 1,
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  secondary: {
    backgroundColor: colors.cardAlt,
    borderColor: colors.border,
    borderWidth: 1,
  },
  disabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: colors.bg,
    fontWeight: "700",
    fontSize: 15,
  },
  secondaryText: {
    color: colors.text,
    fontWeight: "600",
    fontSize: 15,
  },
  scan: {
    marginTop: spacing.md,
    alignItems: "center",
    paddingVertical: spacing.md,
  },
  scanText: {
    color: colors.accent,
    fontSize: 15,
    fontWeight: "600",
  },
  status: {
    marginTop: spacing.sm,
    color: colors.muted,
    fontSize: 14,
  },
  statusOk: {
    color: colors.like,
  },
  statusError: {
    color: colors.dislike,
  },
});
