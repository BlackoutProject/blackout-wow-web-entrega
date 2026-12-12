"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Coins, Clock, GlobeHemisphereWest, ShieldCheck, Sparkle, ArrowClockwise } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import { voteDirectory, type VoteClickSummary } from "@/lib/voting/directory";
import { voteCooldowns } from "@/lib/voting/cooldowns";
import { readVoteCoinsResponse, useVoteCoins, VoteCoinsRequestError } from "@/lib/voting/use-vote-coins";
import { formatVoteCountdown, useVoteClock } from "@/lib/voting/use-vote-clock";
import { voteWalletCopy, voteWalletError } from "@/lib/voting/wallet-copy";
import { VoteCoinsHistory } from "./VoteCoinsPanel";
import { useAuth } from "@/context/AuthContext";
import styles from "./VotingDirectory.module.css";

const copy = {
  es: {
    title:"Tu voto.", accent:"Nuestro reino.", intro:"Haz que más jugadores descubran Blackout. Elige un directorio y lleva al reino un puesto más arriba.",
    support:"VOTACIÓN · COMUNIDAD", destinations:"Dónde votar", choose:"Elige tu próximo destino", wallet:"Tu apoyo cuenta", account:"Para toda tu cuenta",
    how:"Cada directorio tiene su propio plazo. Tu próximo punto estará disponible cuando termine su contador.",
    web:"Solo en la web", rule:"1 clic disponible = 1 Vote Coin", reward:"El punto se guarda en tu cuenta. Después, completa el voto en la página del directorio.",
    home:"Mi cuenta", voting:"Votación", newTab:"Votar", open:"Votar en", balance:"Tus Vote Coins", directories:"directorios", foot:"Blackout crece con su comunidad.",
    loading:"Consultando tus Vote Coins…", retry:"Reintentar", refresh:"Actualizar saldo", saving:"Guardando tu Vote Coin…",
    saved:"1 Vote Coin registrado en tu cuenta.", failed:"No hemos podido confirmar el punto. Reintenta guardarlo; el mismo clic no se contará dos veces.",
    note:"El saldo y el historial también están en Mi cuenta. Los Vote Coins se acumulan para toda tu cuenta web.",
    point:"+1 Vote Coin", wait:"Vuelve en", checking:"Comprobando…", locked:"En espera", unavailable:"No disponible",
    cooldown:"Ya has recibido el punto de esta página. Podrás repetir cuando termine su contador.", complete:"Completar voto en", external:"Abre en otra pestaña", monthly:"1 al mes", monthlyNote:"Reinicio de puntos: día 1, 00:00 UTC", every:"Cada", rules:"Plazos de los directorios", rulesNote:"El contador comienza al registrar tu clic aquí. Cada directorio valida el voto externo y puede aplicar límites por IP o cuenta.",
  },
  en: {
    title:"Your vote.", accent:"Our realm.", intro:"Help more players discover Blackout. Choose a directory and bring the realm one position higher.",
    support:"VOTING · COMMUNITY", destinations:"Where to vote", choose:"Choose your next destination", wallet:"Your support counts", account:"For your whole account",
    how:"Each directory has its own interval. Your next point is available when its countdown ends.",
    web:"On the website", rule:"1 available click = 1 Vote Coin", reward:"Your point is saved to your account. Then complete your vote on the directory page.",
    home:"My account", voting:"Voting", newTab:"Vote", open:"Vote on", balance:"Your Vote Coins", directories:"directories", foot:"Blackout grows with its community.",
    loading:"Loading your Vote Coins…", retry:"Try again", refresh:"Refresh balance", saving:"Saving your Vote Coin…",
    saved:"1 Vote Coin recorded on your account.", failed:"We couldn't confirm the point. Try saving it again; the same click won't be counted twice.",
    note:"Your balance and history are also in My account. Vote Coins accumulate for your whole web account.",
    point:"+1 Vote Coin", wait:"Return in", checking:"Checking…", locked:"On cooldown", unavailable:"Unavailable",
    cooldown:"You already received this page's point. You can try again when its countdown ends.", complete:"Complete vote on", external:"Opens in a new tab", monthly:"1 per month", monthlyNote:"Points reset: 1st, 00:00 UTC", every:"Every", rules:"Directory intervals", rulesNote:"The countdown starts when your click is recorded here. Each directory verifies the external vote and may apply IP or account limits.",
  },
  pt: {
    title:"Seu voto.", accent:"Nosso reino.", intro:"Ajude mais jogadores a descobrir Blackout. Escolha um diretório e leve o reino uma posição acima.",
    support:"VOTAÇÃO · COMUNIDADE", destinations:"Onde votar", choose:"Escolha seu próximo destino", wallet:"Seu apoio conta", account:"Para toda a sua conta",
    how:"Cada diretório tem seu próprio prazo. Seu próximo ponto fica disponível quando o contador terminar.",
    web:"Somente na web", rule:"1 clique disponível = 1 Vote Coin", reward:"Seu ponto é salvo na sua conta. Depois, conclua o voto na página do diretório.",
    home:"Minha conta", voting:"Votação", newTab:"Votar", open:"Votar em", balance:"Seus Vote Coins", directories:"diretórios", foot:"Blackout cresce com sua comunidade.",
    loading:"Carregando seus Vote Coins…", retry:"Tentar novamente", refresh:"Atualizar saldo", saving:"Salvando seu Vote Coin…",
    saved:"1 Vote Coin registrado na sua conta.", failed:"Não foi possível confirmar o ponto. Tente salvá-lo novamente; o mesmo clique não será contado duas vezes.",
    note:"Seu saldo e histórico também estão em Minha conta. Os Vote Coins se acumulam para toda a sua conta web.",
    point:"+1 Vote Coin", wait:"Volte em", checking:"Verificando…", locked:"Em espera", unavailable:"Indisponível",
    cooldown:"Você já recebeu o ponto desta página. Poderá repetir quando o contador terminar.", complete:"Concluir voto em", external:"Abre em outra aba", monthly:"1 por mês", monthlyNote:"Reinício dos pontos: dia 1, 00:00 UTC", every:"A cada", rules:"Prazos dos diretórios", rulesNote:"O contador começa quando seu clique é registrado aqui. Cada diretório valida o voto externo e pode aplicar limites por IP ou conta.",
  },
} as const;
const marks = {topg:"TG",gtop100:"G¹⁰⁰",gametop:"GT",ggserverlist:"GG",gamestop200:"G²⁰⁰",epictop100:"E",x100top:"X¹⁰⁰",topserver:"TS",privateserverindex:"PSI",privateserverhub:"PSH"};
type Site = typeof voteDirectory[number];

export function VotingDirectory({accessToken}:{accessToken:string}) {
  const { logout } = useAuth();
  const {i18n} = useTranslation(), language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language), c = copy[language];
  const [action,setAction] = useState<"idle"|"saving"|"saved"|"failed"|"cooldown">("idle");
  const [savedSite,setSavedSite] = useState<Site|null>(null);
  const wallet = useVoteCoins(accessToken, action === "saving" || action === "failed");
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

  useEffect(() => { if (wallet.error === "session_expired") logout(); }, [wallet.error, logout]);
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
    busy.current=true; setAction("saving"); setSavedSite(null);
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
      const response=await fetch("/api/vote-coins",{method:"POST",headers:{Authorization:`Bearer ${accessToken}`,"Content-Type":"application/json"},body:JSON.stringify(pending.current),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]),cache:"no-store"});
      const data = await readVoteCoinsResponse(response);
      if(!controller.signal.aborted) {
        pending.current=null; wallet.updateSummary(data); setAction("saved"); setSavedSite(site);
        if (popup && !popup.closed) {popup.location.replace(site.url); popups.current.delete(popup);}
      }
    } catch(error) {
      popup?.close();
      if(!controller.signal.aborted) {
        if(error instanceof VoteCoinsRequestError && error.message === "cooldown" && error.summary) {
          pending.current=null; wallet.updateSummary(error.summary); setAction("cooldown");
        } else if(error instanceof Error && error.message === "session_expired") logout();
        else setAction("failed");
      }
    } finally {busy.current=false; requests.current.delete(controller); if(popup) popups.current.delete(popup);}
  }
  function click(site:Site) {
    const availability = summary?.providers.find(provider => provider.key === site.key);
    if(!enabled || !availability || availability.nextVoteAt || pending.current || busy.current) return;
    pending.current={provider:site.key,requestId:crypto.randomUUID()}; void saveClick();
  }
  if (!accessToken) return null;
  const statusText = action === "saving" ? c.saving : action === "failed" ? c.failed : wallet.status === "loading" ? c.loading :
    wallet.status === "unavailable" ? voteWalletError(language,wallet.error) : action === "saved" ? c.saved : action === "cooldown" ? c.cooldown : c.note;

  return <section id="votos" className={styles.directory} aria-labelledby="vote-directory-title">
    <nav className={styles.breadcrumb} aria-label={c.voting}><Link href="/cuenta">{c.home}</Link><span>/</span><span>{c.voting}</span></nav>
    <header className={styles.heading} data-reveal="0"><p className={styles.kicker}><Sparkle size={15} weight="fill"/> BLACKOUT · {c.support}</p><h1 id="vote-directory-title">{c.title}<br/><em>{c.accent}</em></h1><p className={styles.intro}>{c.intro}</p><div className={styles.heroMeta}><span><GlobeHemisphereWest size={18}/>{voteDirectory.length} {c.directories}</span><span><Coins size={18}/>Vote Coins</span></div></header>
    <div className={styles.layout}>
      <aside className={styles.wallet} aria-label={c.balance}>
        <div className={styles.coin} data-ambient-motion aria-hidden="true"><div><Coins size={64} weight="duotone"/></div></div>
        <p className={styles.kicker}>{c.wallet}</p><div className={styles.balance}><strong aria-live="polite">{summary ? BigInt(summary.balance).toLocaleString(language) : "—"}</strong><span>Vote Coins</span></div>
        <p className={styles.walletHint}><ShieldCheck size={17}/>{c.account}</p>
        {summary?.alias && <p className={styles.walletHint}>{wc.alias} · {summary.alias}</p>}
        <div className={styles.rule}><b>{wallet.status === "unavailable" ? wallet.error === "not_ready" ? wc.activation : wc.unavailable : c.rule}</b>{summary && <p>{c.reward}</p>}</div>
        <div className={styles.status} role="status">{statusText}</div>
        {savedSite && <a className={styles.completeVote} href={savedSite.url} target="_blank" rel="noopener noreferrer">{c.complete} {savedSite.name}<ArrowUpRight size={16}/><small>{c.external}</small></a>}
        <div className={styles.status}>
          {action === "failed" ? <button type="button" onClick={()=>void saveClick()}>{c.retry}</button> : <button type="button" disabled={action === "saving" || wallet.status === "loading"} onClick={()=>{setAction("idle");void refresh();}}><ArrowClockwise size={14}/>{wallet.status === "unavailable" ? c.retry : c.refresh}</button>}
        </div>
        <Link className={styles.accountLink} href="/cuenta#vote-coins">{wc.view}<ArrowUpRight size={16}/></Link><span className={styles.webNote}>{c.web}</span>
      </aside>
      <div className={styles.destinations}><div className={styles.sectionHeading}><div><p className={styles.kicker}>{c.destinations}</p><h2>{c.choose}</h2></div><span>{String(voteDirectory.length).padStart(2,"0")}</span></div>
        <p className={styles.how}>{c.how}</p>
        <div className={styles.grid}>{voteDirectory.map((site,index)=> {
          const availability = summary?.providers.find(provider => provider.key === site.key);
          const next = availability?.nextVoteAt ?? null, seconds = remaining(next), rule = voteCooldowns[site.key];
          const waiting = !!next, available = enabled && !!availability && !waiting;
          return <button type="button" key={site.key} data-provider={site.key} data-reveal={index % 2} data-cooldown={waiting} disabled={!available} onClick={()=>click(site)} aria-label={`${c.open} ${site.name} · ${waiting ? c.locked : available ? c.point : unavailableLabel}`} aria-describedby={waiting ? `vote-countdown-${site.key}` : undefined}>
            <span className={styles.providerMark} aria-hidden="true">{marks[site.key]}</span>
            <span className={styles.provider}><strong>{site.name}</strong><small>{"hours" in rule ? `${c.every} ${rule.hours} h` : c.monthly}</small></span><span className={styles.index}>{String(index+1).padStart(2,"0")}</span>
            <span className={styles.cardBottom}>{waiting ? <span className={styles.countdown} id={`vote-countdown-${site.key}`}><Clock size={17}/><span><small>{seconds ? c.wait : c.checking}</small><time dateTime={`PT${seconds}S`}>{formatVoteCountdown(seconds)}</time></span></span> : <span><Coins size={15}/>{available ? c.point : action === "saving" ? c.saving : wallet.status === "loading" ? c.checking : unavailableLabel}</span>}{(waiting || available) && <b>{waiting ? c.locked : c.newTab}{waiting ? <Clock size={17}/> : <ArrowUpRight size={17}/>}</b>}</span>
          </button>;
        })}</div>
        <details className={styles.rules}><summary>{c.rules}</summary><p>{c.rulesNote}</p><ul>{voteDirectory.map(site => {const rule=voteCooldowns[site.key]; return <li key={site.key}><a href={rule.source} target="_blank" rel="noopener noreferrer">{site.name}<ArrowUpRight size={12}/></a><span>{"hours" in rule ? `${rule.hours} h` : c.monthlyNote}</span></li>;})}</ul></details>
        <VoteCoinsHistory summary={summary} language={language}/>
      </div>
    </div><p className={styles.footer}><Sparkle size={14}/>{c.foot}<Sparkle size={14}/></p>
  </section>;
}
