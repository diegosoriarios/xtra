import { CameraView, useCameraPermissions } from "expo-camera";
import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { colors, spacing } from "../theme";

interface QrScannerProps {
  visible: boolean;
  onClose: () => void;
  onResult: (data: string) => void;
}

export function QrScanner({ visible, onClose, onResult }: QrScannerProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [handled, setHandled] = useState(false);

  function handleScan(data: string) {
    if (handled) return;
    setHandled(true);
    onResult(data);
  }

  function close() {
    setHandled(false);
    onClose();
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={close}
      onShow={() => setHandled(false)}
    >
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={styles.title}>Scan pairing QR</Text>
          <Pressable onPress={close} hitSlop={12}>
            <Text style={styles.close}>Close</Text>
          </Pressable>
        </View>

        {!permission ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : !permission.granted ? (
          <View style={styles.center}>
            <Text style={styles.text}>
              Camera access is needed to scan the pairing code.
            </Text>
            <Pressable
              style={styles.button}
              onPress={() => void requestPermission()}
            >
              <Text style={styles.buttonText}>Grant camera access</Text>
            </Pressable>
          </View>
        ) : (
          <CameraView
            style={styles.camera}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={
              handled ? undefined : ({ data }) => handleScan(data)
            }
          />
        )}

        <Text style={styles.hint}>Point at the QR printed by `pnpm pair`.</Text>
      </View>
    </Modal>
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
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "700",
  },
  close: {
    color: colors.accent,
    fontSize: 15,
  },
  camera: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  text: {
    color: colors.muted,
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
  hint: {
    color: colors.muted,
    fontSize: 13,
    textAlign: "center",
    paddingVertical: spacing.md,
  },
});
