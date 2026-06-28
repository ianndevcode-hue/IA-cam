import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { storage } from "@/src/utils/storage";

export type Settings = {
  stripExifLocation: boolean;
  processOnlyWhileCharging: boolean;
  consentCloudUpscale: boolean;
  saveOriginal: boolean;
  gridLines: boolean;
  defaultModelId: string;
  defaultScale: number;
};

const DEFAULTS: Settings = {
  stripExifLocation: true,
  processOnlyWhileCharging: false,
  consentCloudUpscale: false,
  saveOriginal: true,
  gridLines: false,
  defaultModelId: "real-esrgan-4x",
  defaultScale: 4,
};

const SETTINGS_KEY = "iacam.settings.v1";
const ONBOARD_KEY = "iacam.onboarded.v1";
const FAV_KEY = "iacam.favorites.v1";

type Ctx = {
  hydrated: boolean;
  onboardingDone: boolean;
  settings: Settings;
  favorites: string[];
  completeOnboarding: () => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  resetSettings: () => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  isFavorite: (id: string) => boolean;
};

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [onboardingDone, setOnboardingDone] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [favorites, setFavorites] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      const ob = await storage.getItem<boolean>(ONBOARD_KEY, false);
      const raw = await storage.getItem<string>(SETTINGS_KEY, "");
      const favRaw = await storage.getItem<string>(FAV_KEY, "");
      if (raw) {
        try {
          setSettings({ ...DEFAULTS, ...JSON.parse(raw) });
        } catch {
          setSettings(DEFAULTS);
        }
      }
      if (favRaw) {
        try {
          setFavorites(JSON.parse(favRaw));
        } catch {
          setFavorites([]);
        }
      }
      setOnboardingDone(!!ob);
      setHydrated(true);
    })();
  }, []);

  const completeOnboarding = useCallback(async () => {
    setOnboardingDone(true);
    await storage.setItem(ONBOARD_KEY, true);
  }, []);

  const persistSettings = useCallback(async (next: Settings) => {
    setSettings(next);
    await storage.setItem(SETTINGS_KEY, JSON.stringify(next));
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<Settings>) => {
      await persistSettings({ ...settings, ...patch });
    },
    [settings, persistSettings],
  );

  const resetSettings = useCallback(async () => {
    await persistSettings(DEFAULTS);
  }, [persistSettings]);

  const toggleFavorite = useCallback(
    async (id: string) => {
      const next = favorites.includes(id)
        ? favorites.filter((f) => f !== id)
        : [...favorites, id];
      setFavorites(next);
      await storage.setItem(FAV_KEY, JSON.stringify(next));
    },
    [favorites],
  );

  const isFavorite = useCallback((id: string) => favorites.includes(id), [favorites]);

  return (
    <AppCtx.Provider
      value={{
        hydrated,
        onboardingDone,
        settings,
        favorites,
        completeOnboarding,
        updateSettings,
        resetSettings,
        toggleFavorite,
        isFavorite,
      }}
    >
      {children}
    </AppCtx.Provider>
  );
}

export function useApp(): Ctx {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
