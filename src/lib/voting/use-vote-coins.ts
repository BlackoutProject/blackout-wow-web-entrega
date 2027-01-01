"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { voteDirectory, type VoteClickSummary, type VoteDirectoryKey } from "./directory";
import { accountSignal, type Recovery } from "../session-renewal";
import { december2026Podium as votePodium } from "./monthly-podium";

export class VoteCoinsRequestError extends Error {
  constructor(code: string, public readonly summary?: VoteClickSummary) { super(code); }
}

export async function readVoteCoinsResponse(response: Response): Promise<VoteClickSummary> {
  if (response.status === 401) throw new VoteCoinsRequestError("session_expired");
  const data = await response.json();
  const mailed = data?.mailbox?.sent ?? 0;
  if (data?.prize !== undefined && (data.prize?.month !== votePodium.month ||
      !votePodium.winners.some(row => row.rank === data.prize.rank && row.tokens === data.prize.points) ||
      typeof data.prize.at !== "string" || !Number.isFinite(Date.parse(data.prize.at)) ||
      data.balance === null || Number(data.balance) + mailed < data.prize.points))
    throw new VoteCoinsRequestError("temporarily_unavailable");
  if (data?.receivedOnly !== undefined && (data.receivedOnly !== true || data.mailbox !== undefined || data.balance === null))
    throw new VoteCoinsRequestError("temporarily_unavailable");
  if (data?.mailbox !== undefined && (!Number.isSafeInteger(mailed) || mailed < 0 ||
      data.mailbox?.sent !== mailed || !Array.isArray(data.mailbox.characters) || !Array.isArray(data.mailbox.recent)))
    throw new VoteCoinsRequestError("temporarily_unavailable");
  if (data?.award !== undefined && (!data.award || data.balance === null ||
      typeof data.award.at !== "string" || !Number.isFinite(Date.parse(data.award.at)) ||
      (data.award.kind === "gift" ? data.award.points !== 100 :
        data.award.kind !== "opening" || ![150,190,210,230].includes(data.award.points)) ||
      (data.award.giftAt !== undefined && (data.award.kind !== "opening" ||
        typeof data.award.giftAt !== "string" || !Number.isFinite(Date.parse(data.award.giftAt)) ||
        Date.parse(data.award.giftAt) < Date.parse(data.award.at))) ||
      Number(data.balance) + mailed < data.award.points + (data.award.giftAt ? 100 : 0)))
    throw new VoteCoinsRequestError("temporarily_unavailable");
  const cooldown = response.status === 409 && data?.code === "cooldown";
  if (!response.ok && !cooldown) throw new VoteCoinsRequestError(data?.code || "temporarily_unavailable");
  const recent = typeof data?.recentBalance === "string" && /^\d+$/.test(data.recentBalance) &&
    Number.isSafeInteger(Number(data.recentBalance)) && Array.isArray(data.recentHistory) &&
    data.recentHistory.length === Math.min(20, Number(data.recentBalance) + data.pendingCount) &&
    data.recentHistory.every((row: NonNullable<VoteClickSummary["recentHistory"]>[number]) =>
      row && typeof row.id === "string" && typeof row.provider === "string" && typeof row.pending === "boolean" &&
      typeof row.at === "string" && Number.isFinite(Date.parse(row.at)) && row.points === 1);
  const pending = data?.balance === null && Number.isSafeInteger(data.pendingCount) && data.pendingCount >= 0 &&
    data?.history?.length === 0 && (recent || (data.recentBalance === undefined && data.recentHistory === undefined && !data.credited)) &&
    (!data.credited || (data.code === "credited" && response.status === 200 && Number(data.recentBalance) > 0));
  if (!data || (!pending && (typeof data.balance !== "string" || !/^\d+$/.test(data.balance))) ||
    (response.status === 202 && (!pending || data.code !== "queued" || !data.pendingCount)) ||
    !Array.isArray(data.history) || !data.history.every((row: VoteClickSummary["history"][number]) =>
      row && typeof row.id === "string" && typeof row.provider === "string" &&
      typeof row.at === "string" && Number.isFinite(Date.parse(row.at)) && row.points === 1) ||
    typeof data.serverNow !== "string" || !Number.isFinite(Date.parse(data.serverNow)) ||
    !Array.isArray(data.providers) || data.providers.length !== voteDirectory.length ||
    !voteDirectory.every(site => data.providers.filter((p: VoteClickSummary["providers"][number]) => p?.key === site.key).length === 1) ||
    !data.providers.every((p: VoteClickSummary["providers"][number]) => (p.verification == null || p.verification === "click" || p.verification === "check" || p.verification === "callback") &&
      (p.pending === undefined || typeof p.pending === "boolean") &&
      (p.nextVoteAt === null || (typeof p.nextVoteAt === "string" && Number.isFinite(Date.parse(p.nextVoteAt)))))) {
    throw new VoteCoinsRequestError("temporarily_unavailable");
  }
  if (cooldown) throw new VoteCoinsRequestError("cooldown", data);
  return data;
}

// A wallet is an append-only ledger. Two directories can respond out of order.
// Never undo a confirmed receipt or put back an expired timer for this session.
export function latestSummary(previous: VoteClickSummary | null, incoming: VoteClickSummary) {
  if (!previous) return incoming;
  if (previous.balance === null || incoming.balance === null) {
    if (previous.balance !== null) return previous;
    if (incoming.balance !== null) return incoming;
    const receipts = (s: VoteClickSummary) => Number(s.recentBalance ?? 0) + (s.pendingCount ?? 0);
    return receipts(incoming) < receipts(previous) ||
      (receipts(incoming) === receipts(previous) && Date.parse(incoming.serverNow) < Date.parse(previous.serverNow))
      ? previous : incoming;
  }
  // Both earned and mailed totals only increase. Never restore spent tokens from a stale tab.
  if (previous.receivedOnly !== incoming.receivedOnly) {
    const older = Date.parse(incoming.serverNow) < Date.parse(previous.serverNow);
    return older ? previous : incoming;
  }
  const sent = incoming.mailbox?.sent ?? 0, priorSent = previous.mailbox?.sent ?? 0;
  if (sent < priorSent) return previous;
  if (sent > priorSent) return incoming;
  const delta = BigInt(incoming.balance) - BigInt(previous.balance);
  return delta < BigInt(0) || (delta === BigInt(0) && Date.parse(incoming.serverNow) < Date.parse(previous.serverNow))
    ? previous : incoming;
}

export async function recordVoteClick(accessToken: string, provider: VoteDirectoryKey, requestId: string, signal: AbortSignal) {
  const body = JSON.stringify({ provider, requestId });
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch("/api/vote-coins", {
        method: "POST", cache: "no-store", body, signal: accountSignal(11000, signal),
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      });
      return await readVoteCoinsResponse(response);
    } catch (error) {
      if (error instanceof VoteCoinsRequestError) {
        if (!["busy", "temporarily_unavailable"].includes(error.message)) throw error;
      }
      if (signal.aborted || attempt) throw error;
      // One bounded retry uses the exact same receipt, even if the first write succeeded.
      await new Promise(resolve => setTimeout(resolve, 350));
      signal.throwIfAborted?.();
    }
  }
}

export async function verifyAttempt(accessToken: string, site: typeof voteDirectory[number], attempt: string, signal: AbortSignal) {
  const response = await fetch("/api/voting/check/" + site.key, {
    method:"POST", cache:"no-store", signal:accountSignal(16500,signal),
    headers:{ Authorization:"Bearer " + accessToken, "Content-Type":"application/json" },
    body:JSON.stringify({attempt}),
  });
  if (response.status === 202 && (await response.clone().json()).code === "awaiting_vote") return null;
  return readVoteCoinsResponse(response);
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
  const channel = useRef<BroadcastChannel | null>(null);

  const refresh = useCallback(async () => {
    if (!accessToken || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setState(previous => ({ token: accessToken, summary: previous.token === accessToken ? previous.summary : null, status: "loading", error: null }));
    try {
      const response = await fetch("/api/vote-coins", {
        headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store",
        signal: accountSignal(10000, controller.signal),
      });
      const summary = await readVoteCoinsResponse(response);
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
    const restored = (event: PageTransitionEvent) => { if (event.persisted) onReturn(); };
    window.addEventListener("pageshow", restored);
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
      window.removeEventListener("pageshow", restored);
      document.removeEventListener("visibilitychange", onReturn);
      updates?.close();
      if (channel.current === updates) channel.current = null;
    };
  }, [refresh]);

  const updateSummary = useCallback((summary: VoteClickSummary) => {
    request.current?.abort();
    request.current = null;
    setState(previous => ({
      token: accessToken, summary: latestSummary(previous.token === accessToken ? previous.summary : null, summary),
      status: "ready", error: null,
    }));
    try { channel.current?.postMessage("changed"); } catch { /* Notification is optional. */ }
  }, [accessToken]);

  // A changed session must never render the previous account's balance, even for one frame.
  const visible = state.token === accessToken ? state : {
    summary: null, status: accessToken ? "loading" as const : "unavailable" as const, error: null,
  };
  return { ...visible, refresh, updateSummary };
}
