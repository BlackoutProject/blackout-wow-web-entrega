"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowClockwise, ArrowUpRight, ChatCircleText, Clock, Crown, ShieldCheck, ShieldWarning } from "@phosphor-icons/react";
import { useAuth } from "@/context/AuthContext";
import { accountSignal } from "@/lib/session-renewal";
import { DISCORD_INVITE_URL } from "@/lib/site-config";
import { accountCopy } from "@/lib/account-status-copy";
import type { MyAccountStatus } from "@/lib/account-status";
import styles from "./AccountStatusPanel.module.css";

function duration(seconds: number, language: string) {
  const hours = Math.floor(seconds/3600), minutes = Math.floor(seconds/60)%60;
  return hours || minutes ? hours.toLocaleString(language) + " h " + String(minutes).padStart(2,"0") + " min" : seconds + " s";
}

export function AccountStatusDetails({data, language}: {data: MyAccountStatus; language: string}) {
  const c = accountCopy(language);
  const {ban, mute, vipLevel} = data;
  const stamp = (seconds: number) => {
    const date = new Date(seconds * 1000);
    return <time dateTime={date.toISOString()}>{date.toLocaleString(language, {
      day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",timeZone:"UTC",hourCycle:"h23"
    })} UTC</time>;
  };
  const membership = vipLevel === 0 ? c.standard : vipLevel === 1 ? c.vip : vipLevel === 2 ? c.plus : "VIP · " + c.level + " " + vipLevel;
  return <>
    <dl className={styles.grid}>
      <div className={styles.item} data-tone={ban ? "danger" : "good"}>
        <dt>{ban ? <ShieldWarning weight="duotone"/> : <ShieldCheck weight="duotone"/>}{c.access}</dt>
        <dd><strong>{ban ? ban.until === null ? c.permanent : c.temporary : c.normal}</strong>
          {ban && <>
            <span>{c.since} {stamp(ban.start)}</span>
            {ban.until !== null && <span>{c.until} {stamp(ban.until)}</span>}
            {ban.reason && <span><b>{c.reason}</b> · {ban.reason}</span>}
          </>}
        </dd>
      </div>
      <div className={styles.item} data-tone={vipLevel ? "gold" : "neutral"}>
        <dt><Crown weight="duotone"/>{c.plan}</dt>
        <dd><strong>{membership}</strong>
          <span>{vipLevel === 0 ? c.standardInfo : vipLevel <= 2 ? c.lifetime : c.unknown}</span>
          <Link href="/cuenta/showroom">{c.benefits}<ArrowUpRight/></Link>
        </dd>
      </div>
      <div className={styles.item} data-tone={mute ? "danger" : "good"}>
        <dt><ChatCircleText weight="duotone"/>{c.chat}</dt>
        <dd><strong>{mute ? c.muted : c.open}</strong>
          {mute && <>
            {mute.until !== null && <span>{c.until} {stamp(mute.until)}</span>}
            {mute.onLoginSeconds !== null && <span>{c.nextLogin} · {duration(mute.onLoginSeconds,language)}</span>}
            {mute.reason && <span><b>{c.reason}</b> · {mute.reason}</span>}
          </>}
        </dd>
      </div>
      <div className={styles.item} data-tone="neutral">
        <dt><Clock weight="duotone"/>{c.play}</dt>
        <dd><strong>{duration(data.playedSeconds,language)}</strong>
          {data.highestLevel > 0 && <span>{c.highest} · {data.highestLevel}</span>}
          <span>{c.total}</span>
        </dd>
      </div>
    </dl>
    {(ban || mute) && <div className={styles.review}>{c.review}
      {DISCORD_INVITE_URL && <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer">{c.support}<ArrowUpRight/></a>}
    </div>}
    <p className={styles.stamp}>{c.refreshed} · {stamp(data.checkedAt)}</p>
  </>;
}

// Mounted with the current token as key. Logout or an account switch tears down
// the previous view, its pending requests and its refresh timer together.
export function AccountStatusPanel({token, language, children}: {token:string; language:string; children:ReactNode}) {
  const { refreshSession } = useAuth();
  const c = accountCopy(language);
  const [attempt, setAttempt] = useState(0);
  const [data,setData] = useState<MyAccountStatus | null>(null);
  const [status,setStatus] = useState<"loading" | "ready" | "failed" | "pending">("loading");
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let busy = false, last = 0;
    async function refresh() {
      if (busy || controller.signal.aborted) return;
      clearTimeout(timer);
      busy = true;
      let delay = 300_000;
      try {
        const response = await fetch("/api/account/status", {
          signal:accountSignal(18000,controller.signal), cache:"no-store",redirect:"error",
          headers:{Authorization:"Bearer " + token, Accept:"application/json"}
        });
        if (controller.signal.aborted) return;
        if (!response.ok) {
          if (response.status === 503 && (await response.json()).code === "not_ready") {
            if (!controller.signal.aborted) {setData(null);setStatus("pending");}
            return;
          }
          if ([401,403,409].includes(response.status)) setData(null);
          if (response.status === 401) await refreshSession(token);
          throw new Error();
        }
        const result:MyAccountStatus = await response.json();
        if (controller.signal.aborted) return;
        setData(result);
        setStatus("ready");
        for (const end of [result.ban?.until,result.mute?.until]) {
          if (end && end > result.checkedAt) delay = Math.min(delay,(end-result.checkedAt+1)*1000);
        }
      } catch {
        if (!controller.signal.aborted) setStatus("failed");
      } finally {
        busy = false;
        last = Date.now();
        if (!controller.signal.aborted) timer = setTimeout(() => {
          if (!document.hidden) void refresh();
        },delay);
      }
    }
    function onReturn() {
      if (!document.hidden && Date.now()-last > 15_000) void refresh();
    }
    document.addEventListener("visibilitychange",onReturn);
    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange",onReturn);
    };
  },[token,attempt,refreshSession]);
  return <section className={styles.panel} aria-labelledby="my-account-state" aria-busy={status==="loading"}>
    <header className={styles.heading}>
      <h2 id="my-account-state">{c.title}</h2>
      <button type="button" onClick={()=>{setStatus("loading");setAttempt(v=>v+1)}} disabled={status==="loading"}>
        <ArrowClockwise aria-hidden="true"/>{c.refresh}
      </button>
    </header>
    <div className={styles.profile}>{children}</div>
    {status==="loading" && !data && <p className={styles.notice} role="status">{c.checking}</p>}
    {(status==="failed" || status==="pending") && <div className={styles.notice} role="status">
      {status==="pending" ? c.pending : data ? c.stale : c.unavailable}
      {!data && DISCORD_INVITE_URL && <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer">{c.support}<ArrowUpRight/></a>}
    </div>}
    {data && <AccountStatusDetails language={language} data={data}/>}
  </section>;
}
