"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { accountSignal } from "../session-renewal";
import { recordVoteClick, verifyAttempt, VoteCoinsRequestError } from "./use-vote-coins";
import { newVoteRequestId, type voteDirectory, type VoteClickSummary } from "./directory";
import { reserveVoteTab } from "./vote-tab";

type Attempt = {attempt: string; url: string; expires: number};
type Site = typeof voteDirectory[number];
type Mode = VoteClickSummary["providers"][number]["verification"];

function valid(site: Site, data: Attempt) {
  if (!data || !Number.isSafeInteger(data.expires) || data.expires <= Date.now() ||
      typeof data.attempt !== "string" || !/^(?:[a-f0-9]{24}|[a-f0-9]{32}|[a-f0-9]{72}|\d{13}\.[a-f0-9]{36})$/.test(data.attempt) ||
      typeof data.url !== "string") return false;
  try {
    const url = new URL(data.url);
    return !url.username && !url.password && url.origin === new URL(site.url).origin;
  } catch { return false; }
}

export function useVerifiedVote(site: Site, accessToken: string, mode: Mode, storageKey: string,
  waiting: boolean, onReceipt: (summary: VoteClickSummary) => void, refresh: () => Promise<void>,
  onBlocked: (key: Site["key"], url: string) => void) {
  const {refreshSession} = useAuth();
  const requestId = useRef<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  const [active,setActive] = useState<Attempt | null>(null);
  const [pilot,setPilot] = useState<Attempt | null>(null);
  const [action,setAction] = useState<"idle"|"starting"|"checking"|"failed"|"expired">("idle");

  useEffect(() => {
    if (!pilot || mode !== "click") return;
    const task = new AbortController();
    let checking = false;
    async function returned() {
      if (checking || !pilot || document.visibilityState !== "visible") return;
      if (Date.now() >= pilot.expires) { setPilot(null); return; }
      checking = true;
      try {
        const response = await fetch("/api/voting/check/"+site.key,{
          method:"POST",cache:"no-store",signal:accountSignal(9000,task.signal),
          headers:{Authorization:"Bearer "+accessToken,"Content-Type":"application/json"},
          body:JSON.stringify({pilot:pilot.attempt}),
        });
        if (response.ok && (await response.json()).verified === true) setPilot(null);
      } catch { /* Optional trial never controls coins or the countdown. */ }
      finally { checking = false; }
    }
    window.addEventListener("focus",returned);
    document.addEventListener("visibilitychange",returned);
    return () => {
      task.abort();
      window.removeEventListener("focus",returned);
      document.removeEventListener("visibilitychange",returned);
    };
  },[pilot,mode,site.key,accessToken]);

  const save = useCallback((data: Attempt | null) => {
    setActive(data);
    try {
      if (data) sessionStorage.setItem(storageKey,JSON.stringify(data));
      else sessionStorage.removeItem(storageKey);
    } catch { /* In-memory retries remain available in private browsing. */ }
  },[storageKey]);

  useEffect(() => {
    if (!mode) return;
    if (mode === "click") {
      if (waiting) { requestId.current = null; setAction("idle"); }
      return () => { controller.current?.abort(); controller.current = null; };
    }
    if (waiting) {
      save(null);
      setAction("idle");
    } else {
      try {
        const previous = JSON.parse(sessionStorage.getItem(storageKey) || "null");
        if (valid(site,previous)) setActive(previous);
        else sessionStorage.removeItem(storageKey);
      } catch { /* Optional recovery after a page reload. */ }
    }
    return () => { controller.current?.abort(); controller.current = null; };
  },[mode,site,storageKey,waiting,save]);

  const failure = useCallback(async (error: unknown) => {
    if (error instanceof VoteCoinsRequestError) {
      if (error.summary) { onReceipt(error.summary); setAction("idle"); return; }
      if (error.message === "session_expired") await refreshSession(accessToken);
      if (error.message === "expired_vote") { save(null); setAction("expired"); return; }
      if (error.message === "cooldown" || error.message === "provider_unavailable") await refresh();
    }
    setAction("failed");
  },[accessToken,onReceipt,refreshSession,refresh,save]);

  const check = useCallback(async () => {
    if (!active || waiting || !mode || controller.current) return;
    const task = new AbortController();
    controller.current = task;
    setAction("checking");
    try {
      if (mode === "callback") await refresh();
      else {
        const receipt = await verifyAttempt(accessToken,site,active.attempt,task.signal);
        if (!task.signal.aborted && receipt) {
          save(null);
          onReceipt(receipt);
        }
      }
      if (!task.signal.aborted) setAction("idle");
    } catch (error) {
      if (!task.signal.aborted) await failure(error);
    } finally { if (controller.current === task) controller.current = null; }
  },[active,mode,accessToken,waiting,site,refresh,onReceipt,failure,save]);

  useEffect(() => {
    if (!active || waiting || !mode) return;
    let timer: number | undefined;
    const expire = window.setTimeout(() => { save(null); setAction("expired"); }, Math.max(0,active.expires - Date.now()));
    const schedule = (delay: number) => {
      window.clearTimeout(timer);
      if (document.visibilityState !== "visible") return;
      timer = window.setTimeout(() => {
        if (document.visibilityState === "visible") void check();
      },delay);
    };
    const returned = () => schedule(700);
    // A return is only a reason to ask the server. It is never proof of a vote.
    schedule(4000);
    window.addEventListener("focus",returned);
    window.addEventListener("online",returned);
    document.addEventListener("visibilitychange",returned);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(expire);
      window.removeEventListener("focus",returned);
      window.removeEventListener("online",returned);
      document.removeEventListener("visibilitychange",returned);
    };
  },[active,check,mode,waiting,save]);

  async function start(labels: Parameters<typeof reserveVoteTab>[1], note: string) {
    if (!mode || waiting || controller.current) return;
    let popup: ReturnType<typeof reserveVoteTab> = null;
    try { popup = reserveVoteTab(site,labels); } catch { /* A blocked tab has a direct fallback. */ }
    const task = new AbortController();
    controller.current = task;
    setAction("starting");
    try {
      if (mode === "click") {
        // A retry after a network interruption must reuse the same receipt.
        requestId.current ??= newVoteRequestId();
        const receipt = await recordVoteClick(accessToken,site.key,requestId.current,task.signal);
        if (task.signal.aborted) { popup?.close(); return; }
        requestId.current = null;
        onReceipt(receipt);
        setAction("idle");
        const trial = receipt.pilot && valid(site,receipt.pilot) ? receipt.pilot : null;
        if (trial?.check) setPilot(trial);
        const url = trial?.url ?? site.url;
        if (!popup?.open(note,receipt.balance !== null,url)) onBlocked(site.key,url);
        return;
      }
      let data = active;
      if (!data || !valid(site,data)) {
        const response = await fetch("/api/voting/start/" + site.key, {
          method:"POST", cache:"no-store", signal:accountSignal(13500,task.signal),
          headers: { Authorization:"Bearer " + accessToken },
        });
        if (response.status === 401) throw new VoteCoinsRequestError("session_expired");
        const result = await response.json();
        if (!response.ok || !valid(site,result)) throw new VoteCoinsRequestError(result?.code || "invalid_request");
        data = result as Attempt;
        if (task.signal.aborted) { popup?.close(); return; }
        save(data);
      }
      if (!popup?.open(note,false,data.url)) onBlocked(site.key,data.url);
      setAction("idle");
    } catch (error) {
      popup?.close();
      if (!task.signal.aborted) await failure(error);
    } finally { if (controller.current === task) controller.current = null; }
  }
  return {active,action,start,check};
}
