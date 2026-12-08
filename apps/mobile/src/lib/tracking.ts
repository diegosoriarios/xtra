import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { sendEvent } from "./eventQueue";
import { useApiClient } from "./settings";

export function useReaderTracking(itemId: number | null) {
  const client = useApiClient();
  const segmentStart = useRef<number | null>(null);
  const accumulated = useRef(0);

  useEffect(() => {
    if (itemId === null) return;

    accumulated.current = 0;
    segmentStart.current = Date.now();
    void sendEvent(client, { itemId, type: "open" }).catch(() => {});
    void sendEvent(client, { itemId, type: "seen" }).catch(() => {});

    const flushSegment = () => {
      const start = segmentStart.current;
      if (start === null) return;
      segmentStart.current = null;
      accumulated.current += Math.max(0, (Date.now() - start) / 1000);
    };

    const sendDwell = () => {
      const seconds = Math.round(accumulated.current);
      accumulated.current = 0;
      if (seconds < 2) return;
      void sendEvent(client, {
        itemId,
        type: "dwell",
        value: Math.min(seconds, 600),
      }).catch(() => {});
    };

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        if (segmentStart.current === null) segmentStart.current = Date.now();
      } else {
        flushSegment();
        sendDwell();
      }
    });

    return () => {
      subscription.remove();
      flushSegment();
      sendDwell();
    };
  }, [client, itemId]);
}
