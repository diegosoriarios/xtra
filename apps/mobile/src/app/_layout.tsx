import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { asyncStoragePersister, queryClient } from "../lib/queryClient";
import { SettingsProvider } from "../lib/settings";
import { useEventFlush } from "../lib/useEventFlush";

function Bootstrap() {
  useEventFlush();
  return null;
}

export default function RootLayout() {
  return (
    <SettingsProvider>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister: asyncStoragePersister,
          maxAge: 1000 * 60 * 60 * 24,
          buster: "v1",
        }}
      >
        <Bootstrap />
        <Stack screenOptions={{ headerShown: false }} />
        <StatusBar style="light" />
      </PersistQueryClientProvider>
    </SettingsProvider>
  );
}
