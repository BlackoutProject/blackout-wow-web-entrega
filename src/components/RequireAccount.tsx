"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { accountSignal } from "@/lib/session-renewal";
import { apiJson, ApiError } from "@/lib/api";
import { gameAccountProblem, gameIdentity, type AccountProblem } from "@/lib/account-access";
import { AccountAccessNotice } from "./AccountAccessNotice";
import { SessionPending } from "./SessionPending";

async function checkSession(token: string, signal: AbortSignal) {
  const path = "/api/v1/me/game-account";
  try {
    const account = await apiJson<unknown>(path, {
      token, cache: "no-store", signal: accountSignal(4000, signal),
    });
    return !!gameIdentity(account);
  } catch (reason) {
    // Transport failures can affect the API domain while Blackout remains
    // reachable. Never retry a rejection, a missing account or a rate limit.
    if (signal.aborted || (reason instanceof ApiError && reason.status > 0 && reason.status < 500)) throw reason;
    const response = await fetch("/api/account/session", {
      headers: { Authorization: "Bearer " + token }, cache: "no-store",
      redirect: "error", signal: accountSignal(7000, signal),
    });
    if (response.status !== 204) throw new ApiError("session_check_failed", response.status, path);
    return true;
  }
}

/** Do not mount account-only content until the account service confirms the session. */
export function RequireAccount({ children, returnTo }: { children: ReactNode; returnTo: "/votar" | "/cuenta/showroom" }) {
  const { accessToken, isAuthReady, refreshSession } = useAuth();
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
    const deadline = window.setTimeout(() => {
      controller.abort();
      setError("unavailable");
    }, 16000);
    void checkSession(accessToken, controller.signal).then(valid => {
      if (controller.signal.aborted) return;
      if (!valid) setError("unlinked");
      else setVerifiedToken(accessToken);
    }).catch(async reason => {
      if (controller.signal.aborted) return;
      if (reason instanceof ApiError && (reason.status === 401 || reason.status === 403)) {
        const status = await refreshSession(accessToken).catch(() => "unavailable");
        if ((status === "unavailable" || status === "changed") && !controller.signal.aborted) setError("session");
      } else setError(reason instanceof ApiError ? gameAccountProblem(reason.status) : "unavailable");
    }).finally(() => window.clearTimeout(deadline));
    return () => { window.clearTimeout(deadline); controller.abort(); };
  }, [accessToken, isAuthReady, refreshSession, router, returnTo, attempt]);

  useEffect(() => {
    if (!error || error === "unlinked") return;
    const retry = () => setAttempt(value => value + 1);
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [error]);

  if (isAuthReady && accessToken && verifiedToken === accessToken && !error) return children;
  if (accessToken && error) return <AccountAccessNotice problem={error} onRetry={() => setAttempt(value => value + 1)}/>;
  return <SessionPending path={returnTo} redirecting={isAuthReady && !accessToken}/>;
}
