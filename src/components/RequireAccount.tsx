"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/context/AuthContext";
import { accountSignal } from "@/lib/session-renewal";
import { apiJson, ApiError } from "@/lib/api";
import { gameAccountProblem, gameIdentity, type AccountProblem } from "@/lib/account-access";
import { AccountAccessNotice } from "./AccountAccessNotice";

/** Do not mount account-only content until the account service confirms the session. */
export function RequireAccount({ children, returnTo }: { children: ReactNode; returnTo: "/votar" | "/cuenta/showroom" }) {
  const { accessToken, isAuthReady, refreshSession } = useAuth();
  const { t } = useTranslation();
  const router = useRouter();
  const [verifiedToken, setVerifiedToken] = useState<string | null>(null);
  const [error, setError] = useState<AccountProblem | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isAuthReady) return;
    if (!accessToken) { router.replace(`/login?next=${encodeURIComponent(returnTo)}`); return; }
    const controller = new AbortController();
    setError(null);
    setVerifiedToken(null);
    void apiJson<{ accountId: number | string; username: string }>("/api/v1/me/game-account", {
      token: accessToken, cache: "no-store", signal: accountSignal(10000, controller.signal),
    }).then(account => {
      if (controller.signal.aborted) return;
      if (!gameIdentity(account)) setError("unlinked");
      else setVerifiedToken(accessToken);
    }).catch(async reason => {
      if (controller.signal.aborted) return;
      if (reason instanceof ApiError && (reason.status === 401 || reason.status === 403)) {
        const status = await refreshSession(accessToken);
        if (status === "unavailable" && !controller.signal.aborted) setError("session");
      } else setError(reason instanceof ApiError ? gameAccountProblem(reason.status) : "unavailable");
    });
    return () => controller.abort();
  }, [accessToken, isAuthReady, refreshSession, router, returnTo, attempt]);

  if (isAuthReady && accessToken && verifiedToken === accessToken && !error) return children;
  if (accessToken && error) return <AccountAccessNotice problem={error} onRetry={() => setAttempt(value => value + 1)}/>;
  return <div className="mx-auto max-w-xl px-6 py-24 text-center" role="status">
    <p className="my-6 text-zinc-300">{t(isAuthReady && !accessToken ? "account.redirecting" : "account.loadingSession")}</p>
  </div>;
}
