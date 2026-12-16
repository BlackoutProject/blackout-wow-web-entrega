"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { apiJson, type TokenBundle } from "@/lib/api";
import { accountSignal, renewalDelay, sessionRecovery, type Recovery } from "@/lib/session-renewal";

const STORAGE_KEY = "blackout_wow_auth";

type AuthState = {
  accessToken: string | null;
  refreshToken: string | null;
  portalRole: string | null;
};

type AuthContextValue = AuthState & {
  isAuthReady: boolean;
  canManageDashboard: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string, email: string, recaptchaToken?: string) => Promise<void>;
  logout: () => void;
  refreshSession: (token: string, rejected?: boolean) => Promise<Recovery>;
  getAccessToken: () => string | null;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function loadStored(fallback: AuthState): AuthState {
  if (typeof window === "undefined") return { accessToken: null, refreshToken: null, portalRole: null };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { accessToken: null, refreshToken: null, portalRole: null };
    const parsed = JSON.parse(raw) as AuthState;
    return {
      accessToken: typeof parsed.accessToken === "string" ? parsed.accessToken : null,
      refreshToken: typeof parsed.refreshToken === "string" ? parsed.refreshToken : null,
      portalRole: parsed.portalRole ?? inferRoleFromToken(parsed.accessToken ?? null),
    };
  } catch {
    return fallback;
  }
}

function inferRoleFromToken(token: string | null): string | null {
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const decoded = atob(padded);
    const payload = JSON.parse(decoded) as { role?: string };
    if (!payload.role || typeof payload.role !== "string") return null;
    return payload.role.toUpperCase();
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [portalRole, setPortalRole] = useState<string | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const memory = useRef<AuthState>({ accessToken: null, refreshToken: null, portalRole: null });
  const volatile = useRef(false);

  const syncSession = useCallback(() => {
    const s = loadStored(memory.current);
    memory.current = s;
    volatile.current = false;
    setAccessToken(s.accessToken);
    setRefreshToken(s.refreshToken);
    setPortalRole(s.portalRole);
    setIsAuthReady(true);
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea === localStorage && (event.key === STORAGE_KEY || event.key === null)) syncSession();
    };
    syncSession();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [syncSession]);

  const persist = useCallback((tokens: AuthState) => {
    const resolvedRole = tokens.portalRole ?? inferRoleFromToken(tokens.accessToken);
    setAccessToken(tokens.accessToken);
    setRefreshToken(tokens.refreshToken);
    setPortalRole(resolvedRole);
    memory.current = { ...tokens, portalRole: resolvedRole };
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(memory.current));
        volatile.current = false;
      } catch {
        // A blocked or full local store should not prevent sign-in in this tab.
        volatile.current = true;
        try { localStorage.removeItem(STORAGE_KEY); } catch { /* unavailable */ }
      }
    }
  }, []);

  const login = useCallback(
    async (username: string, password: string) => {
      const data = await apiJson<TokenBundle>("/api/v1/auth/login", {
        method: "POST",
        // loginFields has already normalized the submitted name, including any
        // trailing space explicitly kept by a legacy account holder.
        body: JSON.stringify({ username, password }),
        signal: accountSignal(15000),
        cache: "no-store",
      });
      if (!data?.accessToken || typeof data.accessToken !== "string") throw new Error("invalid_session");
      persist({
        accessToken: data.accessToken,
        refreshToken: typeof data.refreshToken === "string" ? data.refreshToken : null,
        portalRole: inferRoleFromToken(data.accessToken),
      });
    },
    [persist]
  );

  const register = useCallback(
    async (username: string, password: string, email: string, recaptchaToken?: string) => {
      await apiJson<{ message: string }>("/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify({
          username: username.trim(),
          password,
          email: email.trim(),
          recaptchaToken,
          recaptcha: recaptchaToken,
          "g-recaptcha-response": recaptchaToken,
        }),
      });
    },
    []
  );

  const logout = useCallback(() => {
    persist({ accessToken: null, refreshToken: null, portalRole: null });
  }, [persist]);

  const recover = useMemo(() => sessionRecovery(
    () => volatile.current ? memory.current : loadStored(memory.current),
    rt => apiJson<TokenBundle>("/api/v1/auth/refresh", {
      method: "POST", cache: "no-store", signal: accountSignal(10000),
      body: JSON.stringify({ refreshToken: rt }),
    }),
    tokens => persist({ ...tokens, portalRole: inferRoleFromToken(tokens.accessToken) })
  ), [persist]);

  const refreshSession = useCallback(async (token: string, rejected = true) => {
    const status = await recover(token, rejected);
    // Storage events may be missed while a tab is frozen. Publish the new
    // session here too, or callers could keep waiting for a token change.
    if (status === "changed" && !volatile.current) syncSession();
    return status;
  }, [recover, syncSession]);

  useEffect(() => {
    if (!accessToken || !refreshToken) return;
    let timer: number | undefined;
    const check = () => {
      window.clearTimeout(timer);
      if (document.visibilityState === "hidden") return;
      const wait = renewalDelay(accessToken, Date.now());
      if (wait === null) return;
      if (wait > 0) timer = window.setTimeout(check, Math.min(wait, 2_147_000_000));
      else void refreshSession(accessToken, false);
    };
    check();
    document.addEventListener("visibilitychange", check);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", check); };
  }, [accessToken, refreshToken, refreshSession]);

  const getAccessToken = useCallback(() => accessToken, [accessToken]);
  const canManageDashboard = portalRole === "ADMIN" || portalRole === "MANAGER";

  const value = useMemo(
    () =>
      ({
        accessToken,
        refreshToken,
        portalRole,
        isAuthReady,
        canManageDashboard,
        login,
        register,
        logout,
        refreshSession,
        getAccessToken,
      }) satisfies AuthContextValue,
    [
      accessToken,
      refreshToken,
      portalRole,
      isAuthReady,
      canManageDashboard,
      login,
      register,
      logout,
      refreshSession,
      getAccessToken,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// A Suspense boundary can hydrate after the provider has read storage. Give
// each consumer the same first render as the server, then publish the current
// session. Otherwise React may leave the server's disabled attribute in place.
const subscribeToHydration = () => () => {};
const onClient = () => true;
const onServer = () => false;

export function useAuth() {
  const ctx = useContext(AuthContext);
  const hydrated = useSyncExternalStore(subscribeToHydration, onClient, onServer);
  if (!ctx) throw new Error("useAuth dentro de AuthProvider");
  if (hydrated || !ctx.isAuthReady) return ctx;
  return {
    ...ctx, isAuthReady: false, accessToken: null, refreshToken: null,
    portalRole: null, canManageDashboard: false,
  };
}
