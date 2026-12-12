"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { voteDirectory, type VoteClickSummary } from "./directory";

export class VoteCoinsRequestError extends Error {
  constructor(code: string, public readonly summary?: VoteClickSummary) { super(code); }
}

export async function readVoteCoinsResponse(response: Response): Promise<VoteClickSummary> {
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

/** Read the server ledger again when returning from a voting page; never store a balance locally. */
export function useVoteCoins(accessToken?: string, paused = false) {
  const [state, setState] = useState<{
    token?: string;
    summary: VoteClickSummary | null;
    status: "loading" | "ready" | "unavailable";
    error: string | null;
  }>({ token: accessToken, summary: null, status: accessToken ? "loading" : "unavailable", error: null });
  const request = useRef<AbortController | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);
  const savedFor = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    if (!accessToken || paused || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setState(previous => ({ token: accessToken, summary: previous.token === accessToken ? previous.summary : null, status: "loading", error: null }));
    try {
      const response = await fetch("/api/vote-coins", {
        headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
      });
      const summary = await readVoteCoinsResponse(response);
      if (!controller.signal.aborted) setState({ token: accessToken, summary, status: "ready", error: null });
    } catch (error) {
      if (!controller.signal.aborted) setState({ token: accessToken, summary: null, status: "unavailable",
        error: error instanceof VoteCoinsRequestError ? error.message : "temporarily_unavailable" });
    } finally {
      if (request.current === controller) request.current = null;
    }
  }, [accessToken, paused]);

  useEffect(() => {
    // Resuming after a POST already has an authoritative balance and cooldowns.
    // Avoid a redundant GET that can replace the receipt with a loading/error state.
    if (!paused) {
      if (savedFor.current !== accessToken) void refresh();
      savedFor.current = null;
    }
    let returnTimer: number | undefined;
    const onReturn = () => {
      if (document.visibilityState !== "visible") return;
      window.clearTimeout(returnTimer);
      returnTimer = window.setTimeout(() => void refresh(), 80);
    };
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    // Messages carry no identity or balance; every tab re-reads its authenticated account.
    const updates = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("blackout-vote-coins") : null;
    channel.current = updates;
    if (updates) updates.onmessage = onReturn;
    return () => {
      window.clearTimeout(returnTimer);
      request.current?.abort();
      request.current = null;
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
      updates?.close();
      if (channel.current === updates) channel.current = null;
    };
  }, [refresh, paused, accessToken]);

  const updateSummary = (summary: VoteClickSummary) => {
    request.current?.abort();
    request.current = null;
    savedFor.current = accessToken ?? null;
    setState({ token: accessToken, summary, status: "ready", error: null });
    channel.current?.postMessage("changed");
  };

  // A changed session must never render the previous account's balance, even for one frame.
  const visible = state.token === accessToken ? state : {
    summary: null, status: accessToken ? "loading" as const : "unavailable" as const, error: null,
  };
  return { ...visible, refresh, updateSummary };
}
