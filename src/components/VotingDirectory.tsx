"use client";

import { memo, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowUpRight, CaretLeft, CaretRight, CheckCircle, Clock, MagnifyingGlass, Trophy, X } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import { newVoteRequestId, voteDirectory, type VoteClickSummary } from "@/lib/voting/directory";
import { reserveVoteTab } from "@/lib/voting/vote-tab";
import { voteCooldowns } from "@/lib/voting/cooldowns";
import { recordVoteClick, useVoteCoins, VoteCoinsRequestError } from "@/lib/voting/use-vote-coins";
import { formatVoteCountdown, useVoteClock } from "@/lib/voting/use-vote-clock";
import { voteWalletError } from "@/lib/voting/wallet-copy";
import { VoteWallet } from "./VoteWallet";
import { useAuth } from "@/context/AuthContext";
import styles from "./VotingDirectory.module.css";

const copy = {
  es: {
    filters: ["Todos", "Disponibles", "En espera"], search: "Buscar sitio", none: "No hay sitios con estos filtros.",
    clear: "Mostrar todos", intervals: "Cuándo puedes volver a votar",
    title:"Vota por", how:"Pulsa «Votar» para ganar 1 Vote Coin. Confirma tu voto en el sitio que se abre.", site:"sitio para votar", sites:"sitios para votar",
    prev:"Anterior", next:"Siguiente", page:"Página", rank:"Top 10 de votos", pending:"Guardando…",
    home:"Mi cuenta", voting:"Votación", newTab:"Votar", open:"Votar en",
    loading:"Consultando tus Vote Coins…", saving:"Guardando tu Vote Coin…",
    opening:"Abriendo", saved:"Tu Vote Coin ya está guardada. Puedes volver a Blackout y elegir otra página.",
    slow:"La página tarda en responder", back:"Volver a Blackout", profile:"Ver ficha del servidor",
    failed:"No pudimos confirmar el punto. Reintenta sin duplicarlo.", retry:"Reintentar", check:"Comprobar y votar",
    point:"+1 Vote Coin", wait:"Próxima moneda en", locked:"Recibida",
    every:"Cada", rulesNote:"El reloj indica cuándo puedes ganar otra moneda en Blackout. Algunos sitios piden el nombre de tu personaje o un captcha y aplican sus propios límites por conexión.",
  },
  en: {
    filters: ["All", "Available", "On cooldown"], search: "Search sites", none: "No sites match these filters.",
    clear: "Show all", intervals: "When you can vote again",
    title:"Vote for", how:"Select “Vote” to earn 1 Vote Coin. Finish voting on the page that opens.", site:"voting site", sites:"voting sites",
    prev:"Previous", next:"Next", page:"Page", rank:"Top 10 voters", pending:"Saving…",
    home:"My account", voting:"Voting", newTab:"Vote", open:"Vote on",
    loading:"Loading your Vote Coins…", saving:"Saving your Vote Coin…",
    opening:"Opening", saved:"Your Vote Coin is saved. You can return to Blackout and choose another site.",
    slow:"This site is taking a while to respond", back:"Back to Blackout", profile:"View server listing",
    failed:"We couldn’t confirm the coin. Retry without double counting.", retry:"Retry", check:"Check and vote",
    point:"+1 Vote Coin", wait:"Next coin in", locked:"Credited",
    every:"Every", rulesNote:"The timer shows when you can earn another coin on Blackout. Some sites ask for your character name or a CAPTCHA and set their own voting limits per connection.",
  },
  pt: {
    filters: ["Todos", "Disponíveis", "Em espera"], search: "Buscar site", none: "Nenhum site corresponde aos filtros.",
    clear: "Mostrar todos", intervals: "Quando você pode votar de novo",
    title:"Vote no", how:"Clique em “Votar” para ganhar 1 Vote Coin. Conclua o voto na página que abrir.", site:"site para votar", sites:"sites para votar",
    prev:"Anterior", next:"Próxima", page:"Página", rank:"Top 10 de votos", pending:"Salvando…",
    home:"Minha conta", voting:"Votação", newTab:"Votar", open:"Votar em",
    loading:"Carregando seus Vote Coins…", saving:"Salvando seu Vote Coin…",
    opening:"Abrindo", saved:"Seu Vote Coin já foi registrado. Você pode voltar ao Blackout e escolher outro site.",
    slow:"O site está demorando para responder", back:"Voltar ao Blackout", profile:"Ver página do servidor",
    failed:"Não foi possível confirmar o ponto. Tente de novo sem duplicá-lo.", retry:"Tentar de novo", check:"Verificar e votar",
    point:"+1 Vote Coin", wait:"Próxima moeda em", locked:"Recebida",
    every:"A cada", rulesNote:"O relógio indica quando você pode ganhar outra moeda no Blackout. Alguns sites pedem o nome do personagem ou um captcha e aplicam limites por conexão.",
  },
} as const;
const marks: Record<Site["key"], string> = {topg:"TG",gtop100:"G¹⁰⁰",gametop:"GT",ggserverlist:"GG",gamestop200:"G²⁰⁰",epictop100:"E",x100top:"X¹⁰⁰",topserver:"TS",privateserverindex:"PSI",xtremetop100:"XT",
  topofmmos:"OM",
  rankedprivate:"RP",
  privateserverws:"PW",
  serveurprive:"SP",
  voterank:"VR",
  mmotopforge:"MF",
  privateservernet:"PN",
  supremetop100:"ST",
  mmotop100:"MT",
  rankserveur:"RS",
  gtopservers:"GS",
  topprivateservers:"TP",
  topmmo:"TM",
  mutop100:"MU",
};

function interval(key: Site["key"], c: CardProps["c"]) {
  const rule = voteCooldowns[key];
  return c.every + " " + (rule.hours === 1.5 ? "1 h 30 min" : rule.hours + " h");
}
type Site = typeof voteDirectory[number];

type CardProps = {
  site: Site;
  c: typeof copy[keyof typeof copy];
  accessToken: string;
  next: string | null;
  seconds: number;
  confirmed: boolean;
  hidden: boolean;
  onReceipt: (data: VoteClickSummary) => void;
  onBlocked: (key: Site["key"]) => void;
};

// RequireAccount already verified the session. A balance request is informational.
// Each POST independently checks the session and this specific directory's timer.
const VoteCard = memo(function VoteCard({site,c,accessToken,next,seconds,confirmed,hidden,onReceipt,onBlocked}:CardProps) {
  const { refreshSession } = useAuth();
  const [action, setAction] = useState<"idle"|"saving"|"failed"|"session">("idle");
  const pending = useRef<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const tab = useRef<ReturnType<typeof reserveVoteTab>>(null);
  const waiting = !!next && seconds > 0;
  const saving = action === "saving";
  const failed = !waiting && (action === "failed" || action === "session");
  const label = waiting ? c.locked : saving ? c.saving : failed ? c.retry : confirmed ? c.point : c.check;

  useEffect(() => () => {
    request.current?.abort();
    tab.current?.close();
  }, []);
  useEffect(() => {
    // Another tab (or a refresh after a lost response) confirmed the credit.
    if (waiting) {
      pending.current = null;
      if (action === "failed" || action === "session") setAction("idle");
    }
  }, [waiting, action]);

  async function click() {
    if (!accessToken || waiting || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setAction("saving");
    try {
      pending.current ??= newVoteRequestId();
      // Reserve a tab in the click gesture. A popup blocker must not cancel the save.
      try {
        tab.current = reserveVoteTab(site, c);
      } catch {
        tab.current?.close();
        tab.current = null;
      }
      const data = await recordVoteClick(accessToken, site.key, pending.current, controller.signal);
      if (controller.signal.aborted) return;
      pending.current = null;
      onReceipt(data);
      setAction("idle");
      // A server-confirmed cooldown also permits reopening the public listing.
      // It never creates another receipt.
      try {
        if (!tab.current?.open()) onBlocked(site.key);
      } catch {
        tab.current?.close();
        onBlocked(site.key);
      }
    } catch (error) {
      tab.current?.close();
      if (controller.signal.aborted) return;
      const code = error instanceof VoteCoinsRequestError ? error.message : "temporarily_unavailable";
      if (code === "session_expired") {
        await refreshSession(accessToken);
        // Never replay a click across sessions. A new token remounts this directory.
      }
      if (!controller.signal.aborted) setAction(
        ["busy", "temporarily_unavailable", "not_ready"].includes(code) ? "failed" : "session"
      );
    } finally {
      tab.current = null;
      request.current = null;
    }
  }

  return <div className={styles.tile} hidden={hidden}>
    <button type="button" data-provider={site.key} data-cooldown={waiting} disabled={waiting || saving}
      onClick={click} aria-label={`${c.open} ${site.name} · ${label}`}
      aria-describedby={waiting ? `vote-countdown-${site.key}` : failed ? `vote-error-${site.key}` : undefined}>
      <span className={styles.providerMark} aria-hidden="true">{marks[site.key]}</span>
      <span className={styles.provider}>
        <strong>{site.name.split(/(?<=[a-z])(?=[A-Z])/).map((part, i) =>
          <span key={i}>{i > 0 && <wbr/>}{part}</span>)}</strong>
        <small>{interval(site.key, c)}</small>
      </span>
      {waiting ? <span className={styles.countdown} id={`vote-countdown-${site.key}`}>
        <small><CheckCircle size={14} weight="fill" aria-hidden/>{c.locked}</small>
        <span className={styles.sr}>{c.wait}</span>
        <time dateTime={`PT${seconds}S`}>{formatVoteCountdown(seconds)}</time>
      </span> : <span className={styles.action} aria-live="polite">
        {saving ? c.pending : failed ? c.retry : c.newTab}{!saving && <ArrowUpRight size={15} weight="bold" aria-hidden/>}
      </span>}
    </button>
    {failed && <p className={styles.failure} role="status" id={`vote-error-${site.key}`}>{c.failed}</p>}
  </div>;
});

// Keep page size and grid columns together, including after rotating a phone.
function columns() {
  const width = document.documentElement.clientWidth;
  return width >= 1270 ? 4 : width >= 970 ? 3 : 2;
}

function watchWidth(notify: () => void) {
  window.addEventListener("resize", notify);
  return () => window.removeEventListener("resize", notify);
}

const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

export function VotingDirectory({accessToken}:{accessToken:string}) {
  const { refreshSession } = useAuth();
  const {i18n} = useTranslation(), language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language), c = copy[language];
  const [blocked,setBlocked] = useState<Site["key"]|null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(0);
  const cols = useSyncExternalStore(watchWidth, columns, () => 2);
  const pageSize = cols * 3;
  const [offset, setOffset] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const swipe = useRef<{x: number; y: number} | null>(null);
  const wallet = useVoteCoins(accessToken, refreshSession);
  const {summary,refresh} = wallet;
  const remaining = useVoteClock(summary);
  const checkedExpiry = useRef<VoteClickSummary|null>(null);
  const expired = !!summary?.providers.some(site => site.nextVoteAt && remaining(site.nextVoteAt) === 0);

  useEffect(() => {
    if (expired && checkedExpiry.current !== summary) {
      checkedExpiry.current = summary;
      void refresh();
    }
  }, [expired, summary, refresh]);

  if (!accessToken) return null;
  const statusText = wallet.status === "loading" && !summary ? c.loading :
    wallet.status === "unavailable" ? voteWalletError(language,wallet.error) : "";

  const siteCount: number = voteDirectory.length;
  const search = normalize(query.trim());
  const state = new Map(summary?.providers.map(p => [p.key, p.nextVoteAt]));
  const canFilter = !!summary && wallet.status !== "unavailable";
  const active = canFilter ? filter : 0;
  const cards = voteDirectory.map(site => {
    const next = state.get(site.key) ?? null;
    const seconds = remaining(next);
    const match = normalize(site.name).includes(search);
    return {site, next, seconds, match, status: seconds > 0 ? 2 : 1};
  });
  const counts = [0, 0, 0];
  for (const card of cards) if (card.match) {
    counts[0]++;
    counts[card.status]++;
  }
  const results = cards.filter(card => card.match && (!active || active === card.status));
  const pages = Math.ceil(results.length / pageSize);
  const page = Math.max(0, Math.min(Math.floor(offset / pageSize), pages - 1));
  const start = page * pageSize;
  const visible = new Set(results.slice(start, start + pageSize));

  function goTo(index: number) {
    if (index < 0 || index >= pages || index === page) return;
    setOffset(index * pageSize);
    if (panel.current && panel.current.getBoundingClientRect().top < 76) {
      panel.current.scrollIntoView({block: "start", behavior: "instant"});
    }
  }

  function reset() {
    setQuery("");
    setFilter(0);
    setOffset(0);
  }

  return <section id="votos" className={styles.directory} aria-labelledby="vote-directory-title">
    <div className={styles.top}>
      <header className={styles.heading}>
        <nav className={styles.breadcrumb} aria-label={c.voting}><Link href="/cuenta">{c.home}</Link><CaretRight size={12}/>{c.voting}</nav>
        <h1 id="vote-directory-title">{c.title} <em>Blackout</em></h1>
        <p>{c.how}</p>
      </header>
      <VoteWallet language={language} summary={summary} remaining={remaining} status={statusText}
        busy={wallet.status === "loading"} failed={wallet.status === "unavailable"} onRefresh={refresh}
        blocked={blocked} onOpen={()=>setBlocked(null)}/>
    </div>

    <div className={styles.panel} ref={panel}>
      <h2 className={styles.sr} id="vote-sites-title">{siteCount} {siteCount === 1 ? c.site : c.sites}</h2>
      <div className={styles.tools}>
        <div className={styles.filters} role="group" aria-labelledby="vote-sites-title">
          {c.filters.map((name, i) => <button key={i} type="button" aria-pressed={i === active}
            disabled={i > 0 && !canFilter} onClick={() => {setFilter(i); setOffset(0);}}>
            {name} <span>{i === 0 || canFilter ? counts[i] : "–"}</span>
          </button>)}
        </div>
        <div className={styles.search}>
          <MagnifyingGlass size={18} aria-hidden/>
          <input type="text" autoComplete="off" maxLength={70} value={query} aria-label={c.search} placeholder={c.search}
            onChange={event => {setQuery(event.target.value); setOffset(0);}} />
          {query && <button type="button" aria-label={c.clear} onClick={reset}><X size={18}/></button>}
        </div>
      </div>
      {!results.length && <p role="status" className={styles.empty}>{c.none} <button type="button" onClick={reset}>{c.clear}</button></p>}
      {/* Keep the original buttons mounted so swiping never cancels a pending receipt or its tab. */}
      <div className={styles.grid} id="vote-grid" style={{gridTemplateColumns: `repeat(${cols},minmax(0,1fr))`}}
        onTouchStart={event => {
          const finger = event.touches[0];
          swipe.current = event.touches.length === 1 ? {x:finger.clientX, y:finger.clientY} : null;
        }}
        onTouchCancel={() => {swipe.current = null;}}
        onTouchEnd={event => {
          const point = swipe.current;
          swipe.current = null;
          if (!point || event.touches.length) return;
          const finger = event.changedTouches[0];
          const dx = finger.clientX - point.x;
          if (Math.abs(dx) >= 55 && Math.abs(dx) > Math.abs(finger.clientY - point.y) * 2) {
            goTo(page + (dx < 0 ? 1 : -1));
          }
        }}>
        {cards.map(card => <VoteCard key={card.site.key} site={card.site} c={c} accessToken={accessToken}
          hidden={!visible.has(card)} next={card.next} seconds={card.seconds}
          confirmed={canFilter && card.seconds === 0} onReceipt={wallet.updateSummary} onBlocked={setBlocked}/>)}
      </div>
      <div className={styles.bottom}>
        <span className={styles.range} aria-live="polite" aria-atomic="true">
          {results.length ? `${start + 1}–${Math.min(start + pageSize, results.length)} / ${results.length}` : "0"}
        </span>
        {pages > 1 && <nav className={styles.pager} aria-label={c.sites}>
          <button type="button" aria-label={c.prev} aria-controls="vote-grid" disabled={page === 0} onClick={()=>goTo(page-1)}>
            <CaretLeft size={18} weight="bold"/>
          </button>
          {Array.from({length:pages}, (_,i) => <button key={i} type="button" aria-label={c.page + " " + (i+1)}
            aria-current={page === i ? "page" : undefined} aria-controls="vote-grid" onClick={()=>goTo(i)}>{i+1}</button>)}
          <button type="button" aria-label={c.next} aria-controls="vote-grid" disabled={page === pages-1} onClick={()=>goTo(page+1)}>
            <CaretRight size={18} weight="bold"/>
          </button>
        </nav>}
        <Link href="/armeria/clasificaciones?category=votes"><Trophy size={18} weight="duotone"/>{c.rank}<ArrowUpRight size={14}/></Link>
      </div>
    </div>
    <details className={styles.rules}><summary><Clock size={17} aria-hidden/>{c.intervals}<CaretRight size={14} aria-hidden/></summary>
      <p>{c.rulesNote}</p>
      <ul>{voteDirectory.map(site => <li key={site.key}>
        <a href={voteCooldowns[site.key].source} target="_blank" rel="noopener noreferrer">{site.name}<ArrowUpRight size={12}/></a>
        <span>{interval(site.key, c)}</span>
      </li>)}</ul>
    </details>
  </section>;
}
