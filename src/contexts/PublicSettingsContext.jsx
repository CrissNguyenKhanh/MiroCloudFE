import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api";

export const FALLBACK_PUBLIC_SETTINGS = Object.freeze({
  systemName: "CloudStay",
  hotelName: "CloudStay Hotel",
  contactHotline: "+84 28 3822 0000",
  contactEmail: "concierge@cloudstay.vn",
  hotelAddress: "TP. Hồ Chí Minh, Việt Nam",
  defaultLanguage: "vi",
  timezone: "Asia/Ho_Chi_Minh",
  defaultCheckInTime: "14:00",
  defaultCheckOutTime: "12:00",
  supportHours: "24/7",
  publicPolicies: {
    cancellationNoticeHours: 24,
    currency: "VND",
  },
});

const PublicSettingsContext = createContext({
  settings: FALLBACK_PUBLIC_SETTINGS,
  loaded: false,
  refreshSettings: async () => FALLBACK_PUBLIC_SETTINGS,
});

export function PublicSettingsProvider({ children }) {
  const [settings, setSettings] = useState(FALLBACK_PUBLIC_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  const refreshSettings = useCallback(async () => {
    if (typeof api?.identity?.getPublicSettings !== "function") {
      return FALLBACK_PUBLIC_SETTINGS;
    }
    try {
      const next = await api.identity.getPublicSettings();
      if (next && typeof next === "object") {
        const merged = {
          ...FALLBACK_PUBLIC_SETTINGS,
          ...next,
          publicPolicies: {
            ...FALLBACK_PUBLIC_SETTINGS.publicPolicies,
            ...(next.publicPolicies ?? {}),
          },
        };
        setSettings(merged);
        setLoaded(true);
        return merged;
      }
    } catch {
      // Keep fallback settings if backend public settings is temporarily unreachable.
    }
    return FALLBACK_PUBLIC_SETTINGS;
  }, []);

  useEffect(() => {
    let active = true;
    if (typeof api?.identity?.getPublicSettings !== "function") return undefined;
    api.identity
      .getPublicSettings()
      .then((next) => {
        if (!active || !next || typeof next !== "object") return;
        setSettings({
          ...FALLBACK_PUBLIC_SETTINGS,
          ...next,
          publicPolicies: {
            ...FALLBACK_PUBLIC_SETTINGS.publicPolicies,
            ...(next.publicPolicies ?? {}),
          },
        });
        setLoaded(true);
      })
      .catch(() => {
        // Keep defaults gracefully.
      });
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo(
    () => ({ settings, loaded, refreshSettings }),
    [loaded, refreshSettings, settings],
  );

  return (
    <PublicSettingsContext.Provider value={value}>
      {children}
    </PublicSettingsContext.Provider>
  );
}

export function usePublicSettings() {
  return useContext(PublicSettingsContext);
}
