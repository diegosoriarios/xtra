import { Ionicons } from "@expo/vector-icons";
import { Link, Redirect, Tabs } from "expo-router";
import { Pressable } from "react-native";
import { LoadingScreen } from "../../components/LoadingScreen";
import { useSettings } from "../../lib/settings";
import { colors } from "../../theme";

export default function MainLayout() {
  const { ready, settings } = useSettings();

  if (!ready) return <LoadingScreen />;
  if (!settings) return <Redirect href="/connect" />;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: "700" },
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Feed",
          headerTitle: "Xtra",
          headerRight: () => <DigestButton />,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="list" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: "Library",
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="bookmark-outline"
              size={size}
              color={color as string}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="sources"
        options={{
          title: "Sources",
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="layers-outline"
              size={size}
              color={color as string}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="settings-outline"
              size={size}
              color={color as string}
            />
          ),
        }}
      />
    </Tabs>
  );
}

function DigestButton() {
  return (
    <Link href="/digest" asChild>
      <Pressable hitSlop={12} style={{ paddingHorizontal: 12 }}>
        <Ionicons
          name="document-text-outline"
          size={22}
          color={colors.accent}
        />
      </Pressable>
    </Link>
  );
}
