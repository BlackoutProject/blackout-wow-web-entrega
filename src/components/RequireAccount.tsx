"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/context/AuthContext";
import { accountSignal } from "@/lib/session-renewal";
import { apiJson, ApiError } from "@/lib/api";
import { useInterfaceCopy } from "@/lib/use-interface-copy";

/** Do not mount account-only content until the account service confirms the session. */
export function RequireAccount({ children, returnTo }: { children: ReactNode; returnTo: "/votar" | "/cuenta/showroom" }) {
  const { accessToken, isAuthReady, refreshSession } = useAuth();
  const { t } = useTranslation(), ui = useInterfaceCopy();
  const router = useRouter();
  const [verifiedToken, setVerifiedToken] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isAuthReady) return;
    if (!accessToken) { router.replace(`/login?next=${encodeURIComponent(returnTo)}`); return; }
    const controller = new AbortController();
    setError(false);
    void apiJson<{ accountId: number | string; username: string }>("/api/v1/me/game-account", {
      token: accessToken, cache: "no-store", signal: accountSignal(10000, controller.signal),
    }).then(account => {
      if (!account || !account.username || !/^[1-9][0-9]*$/.test(String(account.accountId))) throw new Error("invalid_account");
      if (!controller.signal.aborted) setVerifiedToken(accessToken);
    }).catch(async reason => {
      if (controller.signal.aborted) return;
      if (reason instanceof ApiError && (reason.status === 401 || reason.status === 403)) {
        const status = await refreshSession(accessToken);
        if (status === "unavailable" && !controller.signal.aborted) setError(true);
      } else setError(true);
    });
    return () => controller.abort();
  }, [accessToken, isAuthReady, refreshSession, router, returnTo, attempt]);

  if (isAuthReady && accessToken && verifiedToken === accessToken && !error) return children;
  return <div className="mx-auto max-w-xl px-6 py-24 text-center" role="status">
    <p className="my-6 text-zinc-300">{error ? ui("No se ha podido conectar con el servidor. Inténtalo de nuevo en unos minutos.") : t(isAuthReady && !accessToken ? "account.redirecting" : "account.loadingSession")}</p>
    {error && <button className="wc-button" type="button" onClick={() => setAttempt(value => value + 1)}>{ui("Reintentar")}</button>}
  </div>;
}
