"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Coins, Clock, GlobeHemisphereWest, CheckCircle, Sparkle } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import { newVoteRequestId, voteDirectory, type VoteClickSummary } from "@/lib/voting/directory";
import { voteCooldowns } from "@/lib/voting/cooldowns";
import { readVoteCoinsResponse, useVoteCoins, VoteCoinsRequestError } from "@/lib/voting/use-vote-coins";
import { formatVoteCountdown, useVoteClock } from "@/lib/voting/use-vote-clock";
import { voteWalletCopy, voteWalletError } from "@/lib/voting/wallet-copy";
import { VoteCoinsHistory } from "./VoteCoinsPanel";
import { VoteWallet } from "./VoteWallet";
import { LeaderboardLink } from "./armory/LeaderboardLink";
import { useAuth } from "@/context/AuthContext";
import { accountSignal } from "@/lib/session-renewal";
import styles from "./VotingDirectory.module.css";

const copy = {
  es: {
    title:"Tu voto.", accent:"Nuestro reino.", intro:"Haz que más jugadores descubran Blackout. Elige un directorio y lleva al reino un puesto más arriba.",
    support:"VOTACIÓN · COMUNIDAD", destinations:"Dónde votar", choose:"Elige tu próximo destino",
    how:"Cada clic disponible suma 1 Vote Coin. El voto se realiza en la web que se abre.",
    home:"Mi cuenta", voting:"Votación", newTab:"Votar", open:"Votar en", directories:"directorios", foot:"Blackout crece con su comunidad.",
    loading:"Consultando tus Vote Coins…", saving:"Guardando tu Vote Coin…",
    failed:"No hemos podido confirmar el punto. Puedes reintentarlo sin duplicar el saldo.",
    point:"+1 Vote Coin", wait:"Vuelve en", checking:"Comprobando…", locked:"+1 guardado", unavailable:"No disponible",
    monthly:"1 al mes", monthlyNote:"Nuevo voto el día 1 a las 00:00 UTC", every:"Cada", rules:"Plazos de los directorios", rulesNote:"El contador comienza al registrar tu clic aquí. Cada directorio valida el voto externo y puede aplicar límites por IP o cuenta.",
  },
  en: {
    title:"Your vote.", accent:"Our realm.", intro:"Help more players discover Blackout. Choose a directory and bring the realm one position higher.",
    support:"VOTING · COMMUNITY", destinations:"Where to vote", choose:"Choose your next destination",
    how:"Each eligible click earns 1 Vote Coin. Voting takes place on the site that opens.",
    home:"My account", voting:"Voting", newTab:"Vote", open:"Vote on", directories:"directories", foot:"Blackout grows with its community.",
    loading:"Loading your Vote Coins…", saving:"Saving your Vote Coin…",
    failed:"We couldn't confirm the point. You can try again without counting it twice.",
    point:"+1 Vote Coin", wait:"Next vote in", checking:"Checking…", locked:"+1 credited", unavailable:"Unavailable",
    monthly:"1 per month", monthlyNote:"Next vote on the 1st at 00:00 UTC", every:"Every", rules:"Directory intervals", rulesNote:"The countdown starts when your click is recorded here. Each directory verifies the external vote and may apply IP or account limits.",
  },
  pt: {
    title:"Seu voto.", accent:"Nosso reino.", intro:"Ajude mais jogadores a descobrir Blackout. Escolha um diretório e leve o reino uma posição acima.",
    support:"VOTAÇÃO · COMUNIDADE", destinations:"Onde votar", choose:"Escolha seu próximo destino",
    how:"Cada clique disponível soma 1 Vote Coin. A votação acontece no site que abrir.",
    home:"Minha conta", voting:"Votação", newTab:"Votar", open:"Votar em", directories:"diretórios", foot:"Blackout cresce com sua comunidade.",
    loading:"Carregando seus Vote Coins…", saving:"Salvando seu Vote Coin…",
    failed:"Não foi possível confirmar o ponto. Tente novamente sem duplicar o saldo.",
    point:"+1 Vote Coin", wait:"Volte em", checking:"Verificando…", locked:"+1 recebido", unavailable:"Indisponível",
    monthly:"1 por mês", monthlyNote:"Novo voto no dia 1 às 00:00 UTC", every:"A cada", rules:"Prazos dos diretórios", rulesNote:"O contador começa quando seu clique é registrado aqui. Cada diretório valida o voto externo e pode aplicar limites por IP ou conta.",
  },
} as const;
const marks = {topg:"TG",gtop100:"G¹⁰⁰",gametop:"GT",ggserverlist:"GG",gamestop200:"G²⁰⁰",epictop100:"E",x100top:"X¹⁰⁰",topserver:"TS",privateserverindex:"PSI",privateserverhub:"PSH"};
type Site = typeof voteDirectory[number];

export function VotingDirectory({accessToken}:{accessToken:string}) {
  const { refreshSession } = useAuth();
  const {i18n} = useTranslation(), language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language), c = copy[language];
  const [action,setAction] = useState<"idle"|"saving"|"failed">("idle");
  const [blocked,setBlocked] = useState<Site["key"]|null>(null);
  const wallet = useVoteCoins(accessToken, refreshSession, action === "saving" || action === "failed");
  const {summary,refresh} = wallet, wc = voteWalletCopy(language);
  const unavailableLabel = wallet.error === "not_ready" ? wc.paused : c.unavailable;
  const remaining = useVoteClock(summary);
  const enabled = !!accessToken && wallet.status === "ready" && action !== "saving" && action !== "failed";
  const pending = useRef<{provider:Site["key"];requestId:string}|null>(null);
  const requests = useRef(new Set<AbortController>());
  const popups = useRef(new Set<Window>());
  const busy = useRef(false);
  const checkedExpiry = useRef<VoteClickSummary|null>(null);
  const expired = !!summary?.providers.some(site => site.nextVoteAt && remaining(site.nextVoteAt) === 0);

  useEffect(() => {
    // Reaching zero requests server confirmation; a device clock never unlocks a button.
    if (expired && enabled && checkedExpiry.current !== summary) {checkedExpiry.current = summary; void refresh();}
  }, [expired, enabled, summary, refresh]);
  useEffect(() => {
    const active = requests.current, waiting = popups.current;
    return () => {for(const request of active) request.abort(); for(const popup of waiting) popup.close();};
  },[]);

  async function saveClick() {
    if(!accessToken || !pending.current || busy.current) return;
    const site = voteDirectory.find(site => site.key === pending.current?.provider)!;
    busy.current=true; setAction("saving"); setBlocked(null);
    // Reserve a tab in the click gesture; navigate only after the server confirms the point.
    let popup: Window | null = null;
    try {
      popup = window.open("about:blank", "_blank");
      if (popup) {
        popup.opener = null;
        popup.document.title = "Blackout · Vote Coins";
        popup.document.body.textContent = c.saving;
        popups.current.add(popup);
      }
    } catch { popup?.close(); popup = null; }
    const controller = new AbortController(); requests.current.add(controller);
    try {
      const response=await fetch("/api/vote-coins",{method:"POST",headers:{Authorization:`Bearer ${accessToken}`,"Content-Type":"application/json"},body:JSON.stringify(pending.current),signal:accountSignal(10000,controller.signal),cache:"no-store"});
      const data = await readVoteCoinsResponse(response);
      if(!controller.signal.aborted) {
        pending.current=null; wallet.updateSummary(data); setAction("idle");
        // A saved coin remains saved even if the browser blocks navigation.
        try {
          if (popup && !popup.closed) popup.location.replace(site.url);
          else setBlocked(site.key);
        } catch { popup?.close(); setBlocked(site.key); }
      }
    } catch(error) {
      popup?.close();
      if(!controller.signal.aborted) {
        if(error instanceof VoteCoinsRequestError && error.message === "cooldown" && error.summary) {
          pending.current=null; wallet.updateSummary(error.summary); setAction("idle");
        } else if(error instanceof Error && error.message === "session_expired") {
          // A replacement session remounts this directory. Never replay a click across accounts.
          if (await refreshSession(accessToken) === "unavailable" && !controller.signal.aborted) setAction("failed");
        }
        else setAction("failed");
      }
    } finally {busy.current=false; requests.current.delete(controller); if(popup) popups.current.delete(popup);}
  }
  function click(site:Site) {
    const availability = summary?.providers.find(provider => provider.key === site.key);
    if(!enabled || !availability || availability.nextVoteAt || pending.current || busy.current) return;
    pending.current={provider:site.key,requestId:newVoteRequestId()}; void saveClick();
  }
  if (!accessToken) return null;
  const statusText = action === "saving" ? c.saving : action === "failed" ? c.failed : wallet.status === "loading" && !summary ? c.loading :
    wallet.status === "unavailable" ? voteWalletError(language,wallet.error) : "";

  return <section id="votos" className={styles.directory} aria-labelledby="vote-directory-title">
    <nav className={styles.breadcrumb} aria-label={c.voting}><Link href="/cuenta">{c.home}</Link><span>/</span><span>{c.voting}</span></nav>
    <header className={styles.heading} data-reveal="0"><p className={styles.kicker}><Sparkle size={15} weight="fill"/> BLACKOUT · {c.support}</p><h1 id="vote-directory-title">{c.title}<br/><em>{c.accent}</em></h1><p className={styles.intro}>{c.intro}</p><div className={styles.heroMeta}><span><GlobeHemisphereWest size={18}/>{voteDirectory.length} {c.directories}</span><span><Coins size={18}/>Vote Coins</span></div></header>
    <div className={styles.layout}>
      <VoteWallet language={language} summary={summary} remaining={remaining} status={statusText}
        busy={action === "saving" || wallet.status === "loading"} failed={action === "failed" || wallet.status === "unavailable"}
        onRefresh={()=>{if(action === "failed") void saveClick(); else {setAction("idle");void refresh();}}}
        blocked={blocked} onOpen={()=>setBlocked(null)}/>
      <div className={styles.destinations}><div className={styles.sectionHeading}><div><p className={styles.kicker}>{c.destinations}</p><h2>{c.choose}</h2></div><span>{String(voteDirectory.length).padStart(2,"0")}</span></div>
        <p className={styles.how}>{c.how}</p>
        <div className={styles.grid}>{voteDirectory.map((site,index)=> {
          const availability = summary?.providers.find(provider => provider.key === site.key);
          const next = availability?.nextVoteAt ?? null, seconds = remaining(next), rule = voteCooldowns[site.key];
          const waiting = !!next, available = enabled && !!availability && !waiting;
          return <button type="button" key={site.key} data-provider={site.key} data-reveal={index % 2} data-cooldown={waiting} disabled={!available} onClick={()=>click(site)} aria-label={`${c.open} ${site.name} · ${waiting ? c.locked : available ? c.point : unavailableLabel}`} aria-describedby={waiting ? `vote-countdown-${site.key}` : undefined}>
            <span className={styles.providerMark} aria-hidden="true">{marks[site.key]}</span>
            <span className={styles.provider}><strong>{site.name}</strong><small>{"hours" in rule ? `${c.every} ${rule.hours} h` : c.monthly}</small></span><span className={styles.index}>{String(index+1).padStart(2,"0")}</span>
            <span className={styles.cardBottom}>{waiting ? <span className={styles.countdown} id={`vote-countdown-${site.key}`}><Clock size={17}/><span><small>{seconds ? c.wait : c.checking}</small><time dateTime={`PT${seconds}S`}>{formatVoteCountdown(seconds)}</time></span></span> : <span><Coins size={15}/>{available ? c.point : action === "saving" ? c.saving : wallet.status === "loading" ? c.checking : unavailableLabel}</span>}{(waiting || available) && <b>{waiting ? c.locked : c.newTab}{waiting ? <CheckCircle size={17} weight="fill"/> : <ArrowUpRight size={17}/>}</b>}</span>
          </button>;
        })}</div>
        <details className={styles.rules}><summary>{c.rules}</summary><p>{c.rulesNote}</p><ul>{voteDirectory.map(site => {const rule=voteCooldowns[site.key]; return <li key={site.key}><a href={rule.source} target="_blank" rel="noopener noreferrer">{site.name}<ArrowUpRight size={12}/></a><span>{"hours" in rule ? `${rule.hours} h` : c.monthlyNote}</span></li>;})}</ul></details>
        <LeaderboardLink votes/>
        <VoteCoinsHistory summary={summary} language={language}/>
      </div>
    </div><p className={styles.footer}><Sparkle size={14}/>{c.foot}<Sparkle size={14}/></p>
  </section>;
}
