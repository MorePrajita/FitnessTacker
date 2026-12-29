import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import api, { TOKEN_KEY, errorMessage, setUnauthorizedHandler } from "../configs/api";
import type { ActivityEntry, AppContextType, AuthUser, Credentials, FoodEntry, Profile } from "../types";
import { addDays, localDateStr } from "../utils/date";

const USER_KEY = "user";
// The app keeps only the most recent days in memory. Charts and totals come from the server.
const RECENT_DAYS = 8;

const AppContext = createContext<AppContextType | null>(null);

const isHttp = (err: unknown, status: number) => axios.isAxiosError(err) && err.response?.status === status;

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(!!localStorage.getItem(TOKEN_KEY));
  const [isUserFetched, setIsUserFetched] = useState(false);
  const [allFoodLogs, setAllFoodLogs] = useState<FoodEntry[]>([]);
  const [allActivityLogs, setAllActivityLogs] = useState<ActivityEntry[]>([]);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setIsLoggedIn(false);
    setUser(null);
    setProfile(null);
    setAllFoodLogs([]);
    setAllActivityLogs([]);
  }, []);

  const startSession = useCallback((token: string, authUser: AuthUser) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(authUser));
    setUser(authUser);
    setIsLoggedIn(true);
  }, []);

  const fetchProfile = useCallback(async (): Promise<Profile | null> => {
    try {
      const { data } = await api.get<Profile>("/profile");
      setProfile(data);
      return data;
    } catch (err) {
      if (isHttp(err, 404)) {
        setProfile(null); // not onboarded yet: expected, not an error
        return null;
      }
      throw err;
    }
  }, []);

  const fetchRecentLogs = useCallback(async () => {
    const to = localDateStr();
    const params = { from: addDays(to, -(RECENT_DAYS - 1)), to, limit: 500 };
    const [food, activity] = await Promise.all([
      api.get<{ logs: FoodEntry[] }>("/food-log", { params }),
      api.get<{ logs: ActivityEntry[] }>("/activity-logs", { params }),
    ]);
    setAllFoodLogs(food.data.logs ?? []);
    setAllActivityLogs(activity.data.logs ?? []);
  }, []);

  const refreshAppData = useCallback(async () => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    const results = await Promise.allSettled([fetchProfile(), fetchRecentLogs()]);
    const failed = results.find((r) => r.status === "rejected" && !isHttp(r.reason, 401));
    if (failed) toast.error("Couldn't load your latest data. Check your connection.", { id: "load-error" });
  }, [fetchProfile, fetchRecentLogs]);

  const login = useCallback(
    async (credentials: Credentials): Promise<boolean> => {
      try {
        const { data } = await api.post<{ token: string; user: AuthUser }>("/auth/login", {
          email: credentials.email,
          password: credentials.password,
        });
        startSession(data.token, data.user);
        if (data.user.isAdmin) {
          toast.success("Welcome, Admin");
          navigate("/admin");
        } else if (data.user.onboardingCompleted) {
          await refreshAppData();
          toast.success("Welcome back!");
          navigate("/app");
        } else {
          navigate("/onboarding");
        }
        return true;
      } catch (err) {
        toast.error(errorMessage(err, "Login failed"));
        return false;
      }
    },
    [navigate, refreshAppData, startSession]
  );

  const signup = useCallback(
    async (credentials: Credentials): Promise<boolean> => {
      try {
        const { data } = await api.post<{ token: string; user: AuthUser }>("/auth/register", {
          name: credentials.name,
          email: credentials.email,
          password: credentials.password,
        });
        startSession(data.token, data.user);
        toast.success("Account created!");
        navigate("/onboarding");
        return true;
      } catch (err) {
        toast.error(errorMessage(err, "Signup failed"));
        return false;
      }
    },
    [navigate, startSession]
  );

  const logout = useCallback(() => {
    clearSession();
    // Explicit destination: the route guards also send logged-out visitors to /login, and
    // asking for anything else races with them.
    navigate("/login", { replace: true });
  }, [clearSession, navigate]);

  // If any request comes back "401 session invalid/expired", log out cleanly instead of showing empty screens.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
      toast.error("Your session expired. Please log in again.", { id: "session-expired" });
      navigate("/login");
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession, navigate]);

  // On first load: if a token is saved, confirm with the server that it is still valid.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (localStorage.getItem(TOKEN_KEY)) {
        try {
          const { data } = await api.get<{ user: AuthUser }>("/auth/me");
          if (cancelled) return;
          setUser(data.user);
          setIsLoggedIn(true);
          localStorage.setItem(USER_KEY, JSON.stringify(data.user));
          if (!data.user.isAdmin && data.user.onboardingCompleted) await refreshAppData();
        } catch (err) {
          if (isHttp(err, 401)) {
            clearSession();
          } else {
            // Server unreachable: fall back to the cached user so the UI can still render.
            try {
              const cached = localStorage.getItem(USER_KEY);
              if (cached) setUser(JSON.parse(cached) as AuthUser);
              else clearSession();
            } catch {
              clearSession();
            }
          }
        }
      }
      if (!cancelled) setIsUserFetched(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [clearSession, refreshAppData]);

  const value = useMemo<AppContextType>(
    () => ({
      user,
      profile,
      isUserFetched,
      isLoggedIn,
      onboardingCompleted: !!user?.onboardingCompleted || !!profile,
      allFoodLogs,
      allActivityLogs,
      setAllFoodLogs,
      setAllActivityLogs,
      refreshAppData,
      login,
      signup,
      logout,
    }),
    [user, profile, isUserFetched, isLoggedIn, allFoodLogs, allActivityLogs, refreshAppData, login, signup, logout]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAppContext = (): AppContextType => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext must be used inside <AppProvider>");
  return ctx;
};
