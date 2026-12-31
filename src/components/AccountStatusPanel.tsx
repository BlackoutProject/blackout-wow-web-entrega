"use client";
import { resolveAppLanguage } from "@/i18n/settings";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { storeShowcaseCopy } from "@/lib/store-showcase-copy";
import { ArrowClockwise, ArrowUpRight, ChartBar, Check, Clock, Crown, Gift, X, IdentificationBadge, ShieldCheck, ShieldWarning } from "@phosphor-icons/react";
import { useAuth } from "@/context/AuthContext";
import { accountSignal } from "@/lib/session-renewal";
import { DISCORD_INVITE_URL } from "@/lib/site-config";
import { accountCopy } from "@/lib/account-status-copy";
import type { MyAccountStatus } from "@/lib/account-status";
import styles from "./AccountStatusPanel.module.css";
import dynamic from "next/dynamic";

const OwnerActivity = dynamic(() => import("./OwnerActivity"));

function duration(seconds: number, language: string) {
  const hours = Math.floor(seconds/3600), minutes = Math.floor(seconds/60)%60;
  if (!hours) return minutes ? minutes + " min" : seconds + " s";
  return hours.toLocaleString(language) + " h " + String(minutes).padStart(2,"0") + " min";
}

function statusLabels(data: MyAccountStatus, language: string) {
  const c = accountCopy(language);
  const {ban, vipLevel, gmLevel} = data;
  const roles = [c.player, c.moderator, c.master, c.admin];
  return {
    access: ban ? ban.until === null ? c.permanent : c.temporary : c.normal,
    membership: vipLevel === 0 ? c.standard : vipLevel === 1 ? c.vip : vipLevel === 2 ? c.plus : "VIP · " + c.level + " " + vipLevel,
    gm: gmLevel == null ? c.unknown : gmLevel >= 2 ? c.yes : c.no,
    role: gmLevel == null ? null : gmLevel === 0 ? c.player : [roles[gmLevel], c.level + " " + gmLevel].filter(Boolean).join(" · "),
    play: duration(data.playedSeconds, language),
  };
}

function VipBenefits({level, language}: {level:number; language:string}) {
  const panel = useRef<HTMLDialogElement>(null);
  const c = accountCopy(language);
  const vip = storeShowcaseCopy[resolveAppLanguage(language)];
  const active = level === 1 || level === 2;
  const title = level === 2 ? c.plusTitle : level === 1 ? c.vipTitle : c.compare;
  return <>
    <button type="button" className={styles.perksTrigger} aria-haspopup="dialog"
      onClick={()=>panel.current?.showModal()}>
      <Gift weight="duotone" aria-hidden="true"/>{active ? c.benefits : c.compare}
    </button>
    <dialog ref={panel} className={styles.perks} aria-labelledby="vip-benefits-title"
      onClick={event=>{if(event.target===event.currentTarget) panel.current?.close()}}>
      <div className={styles.perksInner}>
        <header>
          <Crown weight="duotone" aria-hidden="true"/>
          <h3 id="vip-benefits-title">{title}</h3>
          <button type="button" aria-label={c.close} onClick={()=>panel.current?.close()}><X aria-hidden="true"/></button>
        </header>
        <p>{level===2 ? vip.plusIntro : vip.vipIntro}</p>
        <div className={styles.plans} data-single={level===1}>
          <section>
            <h4>{level===1 ? vip.account : c.basePerks}</h4>
            <ul>
              <li><Check aria-hidden="true"/><div>{vip.instance}<p>{vip.instanceText}</p></div></li>
              <li><Check aria-hidden="true"/>{vip.vipItems}</li>
              <li><Check aria-hidden="true"/>{vip.bags}</li>
              <li><Check aria-hidden="true"/>{vip.vipMenu}<code>.vip</code></li>
              <li><Check aria-hidden="true"/>{vip.vipBuff}<code>.vbuff</code></li>
            </ul>
          </section>
          {level!==1 && <section>
            <h4>{c.extras}</h4>
            <ul>{[vip.mall,vip.gear,vip.weapons,vip.keys].map(item=>
              <li key={item}><Check aria-hidden="true"/>{item}</li>)}</ul>
          </section>}
        </div>
        <p className={styles.perksHint}>{c.commands}</p>
      </div>
    </dialog>
  </>;
}

export function AccountStatusDetails({data, language}: {data: MyAccountStatus; language: string}) {
  const c = accountCopy(language);
  const {ban, vipLevel} = data;
  const labels = statusLabels(data,language);
  const stamp = (seconds: number) => {
    const date = new Date(seconds * 1000);
    return <time dateTime={date.toISOString()}>{date.toLocaleString(language, {
      day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",timeZone:"UTC",hourCycle:"h23"
    })} UTC</time>;
  };
  return <>
    <dl className={styles.grid}>
      <div className={styles.item} data-tone={ban ? "danger" : "good"}>
        <dt>{ban ? <ShieldWarning weight="duotone"/> : <ShieldCheck weight="duotone"/>}{c.access}</dt>
        <dd><strong>{labels.access}</strong>
          {!ban && <span>{c.clear}</span>}
          {ban && <>
            <span>{c.since} {stamp(ban.start)}</span>
            {ban.until !== null && <span>{c.until} {stamp(ban.until)}</span>}
            {ban.reason && <span><b>{c.reason}</b> · {ban.reason}</span>}
          </>}
        </dd>
      </div>
      <div className={styles.item} data-tone={data.gmLevel != null && data.gmLevel > 0 ? "staff" : "neutral"}>
        <dt><IdentificationBadge weight="duotone"/>{c.gm}</dt>
        <dd><strong>{labels.gm}</strong>
          {labels.role && <span>{labels.role}</span>}
        </dd>
      </div>
      <div className={styles.item} data-tone={vipLevel ? "gold" : "neutral"}>
        <dt><Crown weight="duotone"/>{c.plan}</dt>
        <dd><strong>{labels.membership}</strong>
          {vipLevel > 0 && <span>{c.accountWide}</span>}
          {vipLevel<=2 && <VipBenefits level={vipLevel} language={language}/>}
        </dd>
      </div>
      <div className={styles.item} data-tone="neutral">
        <dt><Clock weight="duotone"/>{c.play}</dt>
        <dd><strong>{labels.play}</strong>
          {data.highestLevel > 0 && <span>{c.highest} · {data.highestLevel}</span>}
          {data.highestLevel > 0 && <span>{c.total}</span>}
        </dd>
      </div>
    </dl>
    {ban && <div className={styles.review}>{c.review}
      {DISCORD_INVITE_URL && <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer">{c.support}<ArrowUpRight/></a>}
    </div>}
    <p className={styles.stamp}>{c.refreshed} · {stamp(data.checkedAt)}</p>
  </>;
}

// Mounted with the current token as key. Logout or an account switch tears down
// the previous view, its pending requests and its refresh timer together.
export function AccountStatusPanel({token, language, children, renderInfo, refreshing, onRefresh}: {
  token:string; language:string; children:ReactNode;
  refreshing: boolean; onRefresh: () => void;
  renderInfo: (rows: {label:string; value:string}[]) => ReactNode;
}) {
  const { refreshSession } = useAuth();
  const c = accountCopy(language);
  const [attempt, setAttempt] = useState(0);
  const [data,setData] = useState<(MyAccountStatus & {canViewActivity?:boolean}) | null>(null);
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
        const end = result.ban?.until;
        if (end && end > result.checkedAt) delay = Math.min(delay,(end-result.checkedAt+1)*1000);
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
  const labels = data && status === "ready" ? statusLabels(data,language) : null;
  const rows = data && labels ? [
    {label:c.access, value:labels.access},
    {label:c.gm, value:data.gmLevel === 0 ? labels.gm : [labels.gm, labels.role].filter(Boolean).join(" · ")},
    {label:c.plan, value:labels.membership},
    {label:c.play, value:labels.play},
  ] : [];
  const updating = status === "loading" || refreshing;
  return <>
    <section className={styles.panel} aria-labelledby="my-account-state" aria-busy={updating}>
      <header className={styles.heading}>
        <h2 id="my-account-state">{c.title}</h2>
        {data?.canViewActivity===true && <a href="#actividad">
          <ChartBar aria-hidden="true" size={19} weight="duotone"/>
          {{es:"Actividad de Blackout",en:"Blackout activity",pt:"Atividade do Blackout",ru:"Активность Blackout",it:"Attività di Blackout",de:"Blackout-Aktivität", fr: "Activité de Blackout"}[resolveAppLanguage(language)]}
        </a>}
        <button type="button" onClick={()=>{
          onRefresh();
          setStatus("loading");
          setAttempt(v=>v+1);
        }} disabled={updating} aria-label={c.refresh} title={c.refresh}>
          <ArrowClockwise aria-hidden="true"/><span>{c.refresh}</span>
        </button>
      </header>
      <div className={styles.profile}>{children}</div>
      {status==="loading" && !data && <div className={styles.notice} role="status">{c.checking}</div>}
      {(status==="failed" || status==="pending") && <div className={styles.notice} role="status">
        {status==="pending" ? c.pending : data ? c.stale : c.unavailable}
        {!data && DISCORD_INVITE_URL && <a href={DISCORD_INVITE_URL} target="_blank" rel="noopener noreferrer">{c.support}<ArrowUpRight/></a>}
      </div>}
      {data && <AccountStatusDetails language={language} data={data}/>}
    </section>
    {data?.canViewActivity === true && <OwnerActivity token={token} language={language}/>}
    {renderInfo(rows)}
  </>;
}
