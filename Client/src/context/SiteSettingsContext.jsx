import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { BUSINESS } from "../utils/constants";
import { setBusiness } from "../utils/business";
import { fetchPublicSettings } from "../services/settingsService";

export const PUBLIC_SETTINGS_UPDATED_EVENT = "lz:public-settings-updated";

const SiteSettingsContext = createContext({
  business: BUSINESS,
  loading: true,
  refresh: () => {},
});

/**
 * Loads the public business profile (contacts, hours, socials, footer text)
 * once per session and shares it with every storefront component. Falls back
 * to the built-in BUSINESS defaults while loading or if the API is down.
 */
export function SiteSettingsProvider({ children }) {
  const [business, setBusinessState] = useState(BUSINESS);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const next = await fetchPublicSettings();
      setBusiness(next);
      setBusinessState(next);
      return next;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchPublicSettings()
      .then((next) => {
        if (!active) return;
        setBusiness(next);
        setBusinessState(next);
      })
      .catch(() => {
        // Keep the built-in fallbacks when the settings API is unreachable.
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    function handleUpdated(event) {
      if (event?.detail && typeof event.detail === "object") {
        setBusiness(event.detail);
        setBusinessState(event.detail);
      } else {
        refresh();
      }
    }

    window.addEventListener(PUBLIC_SETTINGS_UPDATED_EVENT, handleUpdated);
    return () => {
      active = false;
      window.removeEventListener(PUBLIC_SETTINGS_UPDATED_EVENT, handleUpdated);
    };
  }, [refresh]);

  const value = useMemo(
    () => ({ business, loading, refresh }),
    [business, loading, refresh],
  );

  return (
    <SiteSettingsContext.Provider value={value}>
      {children}
    </SiteSettingsContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSiteSettings() {
  return useContext(SiteSettingsContext);
}

export default SiteSettingsContext;
