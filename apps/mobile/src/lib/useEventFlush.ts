import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { AppState } from "react-native";
import { flushEvents } from "./eventQueue";
import { useApiClient, useSettings } from "./settings";

export function useEventFlush() {
  const client = useApiClient();
  const { settings } = useSettings();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!settings) return;

    let active = true;

    async function run() {
      const result = await flushEvents(client).catch(() => ({
        sent: 0,
        remaining: 0,
      }));
      if (!active || result.sent === 0) return;
      void queryClient.invalidateQueries({ queryKey: ["feed"] });
      void queryClient.invalidateQueries({ queryKey: ["saved"] });
      void queryClient.invalidateQueries({ queryKey: ["history"] });
    }

    void run();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void run();
    });
    const interval = setInterval(() => {
      void run();
    }, 60_000);

    return () => {
      active = false;
      subscription.remove();
      clearInterval(interval);
    };
  }, [client, settings, queryClient]);
}
