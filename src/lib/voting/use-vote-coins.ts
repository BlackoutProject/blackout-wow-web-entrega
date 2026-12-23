"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { voteDirectory, type VoteClickSummary, type VoteDirectoryKey } from "./directory";
import { accountSignal, type Recovery } from "../session-renewal";

export class VoteCoinsRequestError extends Error {
  constructor(code: string, public readonly summary?: VoteClickSummary) { super(code); }
}

export async function readVoteCoinsResponse(response: Response): Promise<VoteClickSummary> {
  if (response.status === 401) throw new VoteCoinsRequestError("session_expired");
  const data = await response.json();
  const cooldown = response.status === 409 && data?.code === "cooldown";
  if (!response.ok && !cooldown) throw new VoteCoinsRequestError(data?.code || "temporarily_unavailable");
  if (!data || typeof data.balance !== "string" || !/^\d+$/.test(data.balance) ||
    !Array.isArray(data.history) || !data.history.every((row: VoteClickSummary["history"][number]) =>
      row && typeof row.id === "string" && typeof row.provider === "string" &&
      typeof row.at === "string" && Number.isFinite(Date.parse(row.at)) && row.points === 1) ||
    typeof data.serverNow !== "string" || !Number.isFinite(Date.parse(data.serverNow)) ||
    !Array.isArray(data.providers) || data.providers.length !== voteDirectory.length ||
    !voteDirectory.every(site => data.providers.filter((p: VoteClickSummary["providers"][number]) => p?.key === site.key).length === 1) ||
    !data.providers.every((p: VoteClickSummary["providers"][number]) => p.nextVoteAt === null ||
      (typeof p.nextVoteAt === "string" && Number.isFinite(Date.parse(p.nextVoteAt))))) {
    throw new VoteCoinsRequestError("temporarily_unavailable");
  }
  if (cooldown) throw new VoteCoinsRequestError("cooldown", data);
  return data;
}

// A wallet is an append-only ledger. Two directories can respond out of order.
// Never undo a confirmed receipt or put back an expired timer for this session.
export function latestSummary(previous: VoteClickSummary | null, incoming: VoteClickSummary) {
  if (!previous) return incoming;
  const delta = BigInt(incoming.balance) - BigInt(previous.balance);
  return delta < BigInt(0) || (delta === BigInt(0) && Date.parse(incoming.serverNow) < Date.parse(previous.serverNow))
    ? previous : incoming;
}

export async function startVoteLink(accessToken: string, provider: VoteDirectoryKey, signal: AbortSignal) {
  const site = voteDirectory.find(s => s.key === provider);
  if (!site) throw new VoteCoinsRequestError("provider_unavailable");
  const response = await fetch("/api/voting/start/" + provider, {
    method: "POST", cache: "no-store", keepalive: true, signal: accountSignal(11000, signal),
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    if (response.status === 401) throw new VoteCoinsRequestError("session_expired");
    throw new VoteCoinsRequestError((await response.json()).code || "temporarily_unavailable");
  }
  const data = await response.json();
  if (data?.code !== "pending" || data.credited !== false || typeof data.url !== "string")
    throw new VoteCoinsRequestError("invalid_vote");
  const destination = new URL(data.url);
  if (destination.protocol !== "https:" || destination.port || destination.username || destination.password ||
    destination.hostname.replace(/^www\./, "") !== new URL(site.url).hostname.replace(/^www\./, ""))
    throw new VoteCoinsRequestError("invalid_vote");
  const { url, ...body } = data;
  return { url: String(url), summary: await readVoteCoinsResponse(new Response(JSON.stringify(body))) };
}

/** Read the server ledger again when returning from a voting page; never store a balance locally. */
export function useVoteCoins(accessToken: string, refreshSession: (token: string) => Promise<Recovery>) {
  const [state, setState] = useState<{
    token?: string;
    summary: VoteClickSummary | null;
    status: "loading" | "ready" | "unavailable";
    error: string | null;
  }>({ token: accessToken, summary: null, status: accessToken ? "loading" : "unavailable", error: null });
  const request = useRef<AbortController | null>(null);
  const checking = useRef<{ token: string; games: boolean; x100: boolean } | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);

  const refresh = useCallback(async () => {
    if (!accessToken || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setState(previous => ({ token: accessToken, summary: previous.token === accessToken ? previous.summary : null, status: "loading", error: null }));
    try {
      const pending = checking.current?.token === accessToken ? checking.current : null;
      const read = async (site?: "x100top"|"gamestop200") => {
        const response = await fetch(site ? "/api/voting/check/"+site : "/api/vote-coins", {
          method:site ? "POST" : "GET", headers:{ Authorization: "Bearer "+accessToken },
          cache:"no-store", signal:accountSignal(10000,controller.signal),
        });
        return readVoteCoinsResponse(response);
      };
      const checks = [];
      if (pending?.games) checks.push(read("gamestop200"));
      if (pending?.x100) checks.push(read("x100top"));
      const results = await Promise.allSettled(checks);
      let verified: VoteClickSummary | null = null;
      for (const result of results) {
        if (result.status === "fulfilled") verified = latestSummary(verified,result.value);
        else if (result.reason instanceof VoteCoinsRequestError && result.reason.message === "session_expired") throw result.reason;
      }
      const summary = verified ?? await read();
      if (!controller.signal.aborted) setState(previous => ({
        token: accessToken, summary: latestSummary(previous.token === accessToken ? previous.summary : null, summary),
        status: "ready", error: null,
      }));
    } catch (error) {
      if (!controller.signal.aborted && error instanceof VoteCoinsRequestError && error.message === "session_expired") {
        if (await refreshSession(accessToken) !== "unavailable") return;
        if (!controller.signal.aborted) setState({ token: accessToken, summary: null, status: "unavailable", error: "temporarily_unavailable" });
        return;
      }
      const code = error instanceof VoteCoinsRequestError ? error.message : "temporarily_unavailable";
      if (!controller.signal.aborted) setState(previous => ({ token: accessToken,
        summary: previous.token === accessToken && code === "temporarily_unavailable" ? previous.summary : null,
        status: "unavailable", error: code }));
    } finally {
      if (request.current === controller) request.current = null;
    }
  }, [accessToken, refreshSession]);

  useEffect(() => {
    void refresh();
    let returnTimer: number | undefined;
    const onReturn = () => {
      if (document.visibilityState !== "visible") return;
      window.clearTimeout(returnTimer);
      returnTimer = window.setTimeout(() => void refresh(), 80);
    };
    window.addEventListener("focus", onReturn);
    window.addEventListener("online", onReturn);
    window.addEventListener("pageshow", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    // Messages carry no identity or balance; every tab re-reads its authenticated account.
    let updates: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") updates = new BroadcastChannel("blackout-vote-coins");
    } catch { /* Cross-tab notifications can be blocked by browser privacy settings. */ }
    channel.current = updates;
    if (updates) updates.onmessage = onReturn;
    return () => {
      window.clearTimeout(returnTimer);
      request.current?.abort();
      request.current = null;
      window.removeEventListener("focus", onReturn);
      window.removeEventListener("online", onReturn);
      window.removeEventListener("pageshow", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
      updates?.close();
      if (channel.current === updates) channel.current = null;
    };
  }, [refresh]);

  const active = state.token === accessToken ? state.summary?.providers : undefined;
  const needsCheck = !!active?.some(site => site.key === "gamestop200" && site.pendingUntil);
  const x100 = !!active?.some(site => site.key === "x100top" && site.lookup === true && site.pendingUntil);
  const hasPending = !!active?.some(site => site.pendingUntil);
  useEffect(() => {
    checking.current = { token:accessToken, games:needsCheck, x100 };
    if (!hasPending) return;
    // Returning in the same tab can mount a new wallet after pageshow.
    const first = needsCheck || x100 ? window.setTimeout(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 1800) : undefined;
    let attempts = 0;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void refresh();
      if (++attempts >= 8) window.clearInterval(id);
    }, 15000);
    return () => { window.clearTimeout(first); window.clearInterval(id); };
  }, [accessToken, hasPending, needsCheck, x100, refresh]);

  const updateSummary = (summary: VoteClickSummary) => {
    request.current?.abort();
    request.current = null;
    setState(previous => ({
      token: accessToken, summary: latestSummary(previous.token === accessToken ? previous.summary : null, summary),
      status: "ready", error: null,
    }));
    try { channel.current?.postMessage("changed"); } catch { /* Notification is optional. */ }
  };

  // A changed session must never render the previous account's balance, even for one frame.
  const visible = state.token === accessToken ? state : {
    summary: null, status: accessToken ? "loading" as const : "unavailable" as const, error: null,
  };
  return { ...visible, refresh, updateSummary };
}
