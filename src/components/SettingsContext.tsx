import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { AppSettings } from "../lib/model/types";
import { DEFAULT_SETTINGS, getSettings, saveSettings } from "../lib/db/index";

export interface SettingsContextValue {
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  isOffline: boolean;
  pretendOffline: boolean;
  setPretendOffline: (v: boolean) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const settingsRef = useRef<AppSettings>(DEFAULT_SETTINGS);
  const [browserOffline, setBrowserOffline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? !navigator.onLine : false
  );
  const [pretendOffline, setPretendOffline] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    getSettings()
      .then((loaded) => {
        if (!active || !loaded) return;
        const merged: AppSettings = { ...DEFAULT_SETTINGS, ...loaded };
        settingsRef.current = merged;
        setSettings(merged);
      })
      .catch(() => {
        // Keep defaults if IndexedDB is temporarily unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleOnline = () => setBrowserOffline(false);
    const handleOffline = () => setBrowserOffline(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    const next: AppSettings = { ...settingsRef.current, ...patch };
    settingsRef.current = next;
    setSettings(next);
    try {
      await saveSettings(next);
    } catch {
      // Non-fatal in private browsing or restricted storage modes
    }
  }, []);

  const isOffline = browserOffline || pretendOffline;

  return (
    <SettingsContext.Provider
      value={{
        settings,
        updateSettings,
        isOffline,
        pretendOffline,
        setPretendOffline,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return ctx;
}
