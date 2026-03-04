import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { supabase } from "../lib/supabaseClient";

interface AuthUser {
  id: string;
  identifier: string;
  displayName?: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  initializing: boolean;
  loading: boolean;
  login: (identifier: string, password: string, remember: boolean) => Promise<void>;
  register: (identifier: string, password: string, displayName?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [loading, setLoading] = useState(false);

  const toEmail = useCallback((identifier: string) => {
    return `${identifier}@users.vulnguide.com`;
  }, []);

  const mapUser = useCallback(
    (sessionUser: NonNullable<Awaited<ReturnType<typeof supabase.auth.getSession>>["data"]["session"]>["user"]) => {
      const metadata = sessionUser.user_metadata ?? {};
      const identifier =
        metadata.user_id ??
        sessionUser.email?.replace(/@app\.local$/i, "") ??
        sessionUser.email ??
        "";
      return {
        id: sessionUser.id,
        identifier,
        displayName: metadata.display_name ?? null,
      };
    },
    [],
  );

  useEffect(() => {
    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        const sessionUser = data.session?.user;
        if (sessionUser) {
          setUser(mapUser(sessionUser));
        }
      })
      .finally(() => setInitializing(false));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const sessionUser = session?.user;
      setUser(sessionUser ? mapUser(sessionUser) : null);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = useCallback(
    async (identifier: string, password: string, remember: boolean) => {
      setLoading(true);
      try {
        const email = toEmail(identifier);
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) {
          throw error;
        }

        if (!remember) {
          await supabase.auth.updateUser({
            data: { session_expires_at: Date.now() + 60 * 60 * 1000 },
          });
        }

        if (data.user) {
          setUser(mapUser(data.user));
        }
      } finally {
        setLoading(false);
      }
    },
    [mapUser, toEmail],
  );

  const register = useCallback(
    async (identifier: string, password: string, displayName?: string) => {
      setLoading(true);
      try {
        const email = toEmail(identifier);
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { user_id: identifier, display_name: displayName ?? identifier },
          },
        });
        if (error) {
          throw error;
        }

        if (data.user) {
          setUser(mapUser(data.user));
        }
      } finally {
        setLoading(false);
      }
    },
    [mapUser, toEmail],
  );

  const logout = useCallback(async () => {
    setLoading(true);
    try {
      sessionStorage.setItem("vulnguide:postLoginRedirect", "/");
      sessionStorage.removeItem("vulnguide:homeState");
      await supabase.auth.signOut();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const value = useMemo(
    () => ({ user, initializing, loading, login, register, logout }),
    [user, initializing, loading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
