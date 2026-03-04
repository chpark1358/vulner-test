import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "./AuthContext";
import type { UserSettings } from "../types";

interface SettingsState {
  theme: "light" | "dark";
  pageSize: number;
  favorites: string[];
  searchHistory: string[];
  recentItems: string[];
}

const LOCAL_KEY = "vulnguide:settings";

const defaultState: SettingsState = {
  theme: "light",
  pageSize: 10,
  favorites: [],
  searchHistory: [],
  recentItems: [],
};

interface SettingsContextValue {
  settings: SettingsState;
  setTheme: (theme: "light" | "dark") => void;
  toggleFavorite: (code: string) => void;
  pushSearchHistory: (term: string) => void;
  removeSearchHistory: (term: string) => void;
  clearSearchHistory: () => void;
  setPageSize: (size: number) => void;
  recordRecentItem: (code: string) => void;
}

const SettingsContext = createContext<SettingsContextValue | undefined>(undefined);

function loadLocalSettings(): SettingsState {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw);
    return {
      ...defaultState,
      ...parsed,
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
    };
  } catch {
    return defaultState;
  }
}

async function upsertSettings(userId: string, settings: Partial<UserSettings>) {
  await supabase
    .from("user_settings")
    .upsert({ user_id: userId, ...settings }, { onConflict: "user_id" });
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const { user, initializing } = useAuth();
  const [settings, setSettings] = useState<SettingsState>(() => loadLocalSettings());
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (settings.theme === "dark") {
      document.body.classList.add("theme-dark");
    } else {
      document.body.classList.remove("theme-dark");
    }
  }, [settings.theme]);

  useEffect(() => {
    const payload = user
      ? settings
      : {
          ...settings,
          favorites: [],
        };
    localStorage.setItem(LOCAL_KEY, JSON.stringify(payload));
  }, [settings, user]);

  useEffect(() => {
    if (!user || initializing) return;

    const userId = user.id;

    async function fetchSettings() {
      const { data } = await supabase
        .from("user_settings")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();

      const typed = data as UserSettings | null;
      if (!typed) return;

      setSettings((prev) => ({
        theme: typed.theme ?? prev.theme,
        pageSize: typed.page_size ?? prev.pageSize,
        favorites: typed.favorites ?? prev.favorites,
        searchHistory: typed.search_history ?? prev.searchHistory,
        recentItems: typed.recent_items ?? prev.recentItems,
      }));
    }

    fetchSettings().catch((error) => {
      console.error("사용자 설정을 불러오지 못했습니다.", error);
    });
  }, [user, initializing]);

  const persist = useCallback(
    async (next: SettingsState) => {
      if (!user) return;
      try {
        const payload: UserSettings = {
          theme: next.theme,
          page_size: next.pageSize,
          favorites: next.favorites,
          search_history: next.searchHistory,
          recent_items: next.recentItems,
        };
        await upsertSettings(user.id, payload);
      } catch (error) {
        console.error("설정 저장 실패", error);
      }
    },
    [user],
  );

  const setTheme = useCallback(
    (theme: "light" | "dark") => {
      setSettings((prev) => {
        const next = { ...prev, theme };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const setPageSize = useCallback(
    (size: number) => {
      setSettings((prev) => {
        const next = { ...prev, pageSize: size };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const toggleFavorite = useCallback(
    (code: string) => {
      setSettings((prev) => {
        const favorites = new Set(prev.favorites);
        if (favorites.has(code)) {
          favorites.delete(code);
        } else {
          favorites.add(code);
        }
        const next = { ...prev, favorites: Array.from(favorites) };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const pushSearchHistory = useCallback(
    (term: string) => {
      setSettings((prev) => {
        const history = prev.searchHistory.filter((item) => item !== term);
        history.unshift(term);
        const next = { ...prev, searchHistory: history.slice(0, 8) };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const removeSearchHistory = useCallback(
    (term: string) => {
      setSettings((prev) => {
        const history = prev.searchHistory.filter((item) => item !== term);
        const next = { ...prev, searchHistory: history };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const clearSearchHistory = useCallback(() => {
    setSettings((prev) => {
      const next = { ...prev, searchHistory: [] };
      persist(next);
      return next;
    });
  }, [persist]);

  useEffect(() => {
    if (!user) {
      if (hasMountedRef.current) {
        setSettings((prev) => ({
          ...prev,
          favorites: [],
        }));
      }
    } else {
      hasMountedRef.current = true;
    }
  }, [user]);

  const recordRecentItem = useCallback(
    (code: string) => {
      setSettings((prev) => {
        const items = prev.recentItems.filter((value) => value !== code);
        items.unshift(code);
        const next = { ...prev, recentItems: items.slice(0, 10) };
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const value = useMemo(
    () => ({
      settings,
      setTheme,
      toggleFavorite,
      pushSearchHistory,
      removeSearchHistory,
      clearSearchHistory,
      setPageSize,
      recordRecentItem,
    }),
    [
      settings,
      setTheme,
      toggleFavorite,
      pushSearchHistory,
      removeSearchHistory,
      clearSearchHistory,
      setPageSize,
      recordRecentItem,
    ],
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used within SettingsProvider");
  }
  return context;
}
