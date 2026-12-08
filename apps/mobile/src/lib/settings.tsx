import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createClient, normalizeBaseUrl, type XtraClient } from "./api";

const URL_KEY = "xtra.serverUrl";
const TOKEN_KEY = "xtra.token";

export interface Settings {
  baseUrl: string;
  token: string;
}

interface SettingsContextValue {
  settings: Settings | null;
  ready: boolean;
  save: (next: Settings) => Promise<void>;
  clear: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [url, token] = await Promise.all([
          AsyncStorage.getItem(URL_KEY),
          SecureStore.getItemAsync(TOKEN_KEY),
        ]);
        if (active && url) {
          setSettings({ baseUrl: normalizeBaseUrl(url), token: token ?? "" });
        }
      } finally {
        if (active) setReady(true);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const save = useCallback(async (next: Settings) => {
    const baseUrl = normalizeBaseUrl(next.baseUrl);
    const token = next.token.trim();
    await AsyncStorage.setItem(URL_KEY, baseUrl);
    if (token) {
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
    setSettings({ baseUrl, token });
  }, []);

  const clear = useCallback(async () => {
    await AsyncStorage.removeItem(URL_KEY);
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    setSettings(null);
  }, []);

  const value = useMemo(
    () => ({ settings, ready, save, clear }),
    [settings, ready, save, clear],
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const value = useContext(SettingsContext);
  if (!value) {
    throw new Error("useSettings must be used within SettingsProvider");
  }
  return value;
}

export function useApiClient(): XtraClient {
  const { settings } = useSettings();
  return useMemo(
    () =>
      createClient({
        baseUrl: settings?.baseUrl ?? "",
        token: settings?.token ?? "",
      }),
    [settings],
  );
}
