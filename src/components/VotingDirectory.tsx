"use client";

import { memo, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Coins, Clock, CheckCircle, Sparkle, MagnifyingGlass, X } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import { newVoteRequestId, voteDirectory, type VoteClickSummary } from "@/lib/voting/directory";
import { reserveVoteTab } from "@/lib/voting/vote-tab";
import { voteCooldowns } from "@/lib/voting/cooldowns";
import { recordVoteClick, useVoteCoins, VoteCoinsRequestError } from "@/lib/voting/use-vote-coins";
import { formatVoteCountdown, useVoteClock } from "@/lib/voting/use-vote-clock";
import { voteWalletError } from "@/lib/voting/wallet-copy";
import { VoteCoinsHistory } from "./VoteCoinsPanel";
import { VoteWallet } from "./VoteWallet";
import { LeaderboardLink } from "./armory/LeaderboardLink";
import { useAuth } from "@/context/AuthContext";
import styles from "./VotingDirectory.module.css";

const copy = {
  es: {
    filters: ["Todos", "Disponibles", "En espera"], search: "Buscar sitio", none: "No hay sitios con estos filtros.",
    clear: "Mostrar todos", login: "Requiere cuenta en este sitio", intervals: "Plazos de las Vote Coins",
    title:"Tu voto.", accent:"Nuestro reino.", intro:"Ayuda a más jugadores a descubrir Blackout.",
    support:"VOTACIÓN · COMUNIDAD", site:"sitio para votar", sites:"sitios para votar",
    how:"Pulsa «Votar» para sumar 1 Vote Coin a tu cuenta. Luego vota en la página que se abre.",
    timer:"Cada reloj indica cuándo puedes ganar otra moneda en ese sitio.",
    home:"Mi cuenta", voting:"Votación", newTab:"Votar", open:"Votar en", foot:"Blackout crece con su comunidad.",
    loading:"Consultando tus Vote Coins…", saving:"Guardando tu Vote Coin…",
    opening:"Abriendo", saved:"Tu Vote Coin ya está guardada. Puedes volver a Blackout y elegir otra página.",
    slow:"La página tarda en responder", back:"Volver a Blackout", profile:"Ver ficha del servidor",
    gtop:"Espera unos segundos a que GTop100 active el botón «Vote».",
    failed:"No pudimos confirmar el punto. Reintenta sin duplicarlo.", retry:"Reintentar", check:"Comprobar y votar",
    point:"+1 Vote Coin", wait:"Próxima moneda en", checking:"Comprobando…", locked:"Recibida", unavailable:"No disponible",
    monthly:"1 al mes", monthlyNote:"Nuevo voto el día 1 a las 00:00 UTC", every:"Cada", rules:"Plazos de los directorios", rulesNote:"El contador comienza al registrar tu clic aquí. Cada directorio valida el voto externo y puede aplicar límites por IP o cuenta.",
  },
  en: {
    filters: ["All", "Available", "On cooldown"], search: "Search sites", none: "No sites match these filters.",
    clear: "Show all", login: "Site account required", intervals: "Vote Coin intervals",
    title:"Your vote.", accent:"Our realm.", intro:"Help more players discover Blackout.",
    support:"VOTING · COMMUNITY", site:"voting site", sites:"voting sites",
    how:"Select “Vote” to earn 1 Vote Coin for your account. Then cast your vote on the page that opens.",
    timer:"Each timer shows when you can earn another coin on that site.",
    home:"My account", voting:"Voting", newTab:"Vote", open:"Vote on", foot:"Blackout grows with its community.",
    loading:"Loading your Vote Coins…", saving:"Saving your Vote Coin…",
    opening:"Opening", saved:"Your Vote Coin is saved. You can return to Blackout and choose another site.",
    slow:"This site is taking a while to respond", back:"Back to Blackout", profile:"View server listing",
    gtop:"Wait a few seconds for GTop100 to enable the Vote button.",
    failed:"We couldn’t confirm the coin. Retry without double counting.", retry:"Retry", check:"Check and vote",
    point:"+1 Vote Coin", wait:"Next coin in", checking:"Checking…", locked:"Credited", unavailable:"Unavailable",
    monthly:"1 per month", monthlyNote:"Next vote on the 1st at 00:00 UTC", every:"Every", rules:"Directory intervals", rulesNote:"The countdown starts when your click is recorded here. Each directory verifies the external vote and may apply IP or account limits.",
  },
  pt: {
    filters: ["Todos", "Disponíveis", "Em espera"], search: "Buscar site", none: "Nenhum site corresponde aos filtros.",
    clear: "Mostrar todos", login: "Exige uma conta nesse site", intervals: "Prazos dos Vote Coins",
    title:"Seu voto.", accent:"Nosso reino.", intro:"Ajude mais jogadores a descobrir Blackout.",
    support:"VOTAÇÃO · COMUNIDADE", site:"site para votar", sites:"sites para votar",
    how:"Selecione “Votar” para ganhar 1 Vote Coin na sua conta. Depois, vote na página que abrir.",
    timer:"Cada relógio indica quando você pode ganhar outra moeda nesse site.",
    home:"Minha conta", voting:"Votação", newTab:"Votar", open:"Votar em", foot:"Blackout cresce com sua comunidade.",
    loading:"Carregando seus Vote Coins…", saving:"Salvando seu Vote Coin…",
    opening:"Abrindo", saved:"Seu Vote Coin já foi registrado. Você pode voltar ao Blackout e escolher outro site.",
    slow:"O site está demorando para responder", back:"Voltar ao Blackout", profile:"Ver página do servidor",
    gtop:"Aguarde alguns segundos até o GTop100 ativar o botão Vote.",
    failed:"Não foi possível confirmar o ponto. Tente de novo sem duplicá-lo.", retry:"Tentar de novo", check:"Verificar e votar",
    point:"+1 Vote Coin", wait:"Próxima moeda em", checking:"Verificando…", locked:"Recebida", unavailable:"Indisponível",
    monthly:"1 por mês", monthlyNote:"Novo voto no dia 1 às 00:00 UTC", every:"A cada", rules:"Prazos dos diretórios", rulesNote:"O contador começa quando seu clique é registrado aqui. Cada diretório valida o voto externo e pode aplicar limites por IP ou conta.",
  },
} as const;
const marks = {topg:"TG",gtop100:"G¹⁰⁰",gametop:"GT",ggserverlist:"GG",gamestop200:"G²⁰⁰",epictop100:"E",x100top:"X¹⁰⁰",topserver:"TS",privateserverindex:"PSI",privateserverhub:"PSH",xtremetop100:"XT",
  topofmmos:"OM",
  serverlist101:"SL",
  nostalgic:"NG",
  top100arena:"TA",
  rankedprivate:"RP",
  privateserverws:"PW",
  serveurprive:"SP",
  voterank:"VR",
  mmotopforge:"MF",
  privateservernet:"PN",
  privateservers:"PS",
  supremetop100:"ST",
  mmotop100:"MT",
  rankserveur:"RS",
  gtopservers:"GS",
  topprivateservers:"TP",
  topmmo:"TM",
  silkroadtop:"SR",
  mutop100:"MU",
  wowservers:"WS",
  arenatop100:"AT",
  mmorpgtop:"MM"
};

function interval(key: Site["key"], c: CardProps["c"], detail = false) {
  const rule = voteCooldowns[key];
  if ("monthly" in rule) return detail ? c.monthlyNote : c.monthly;
  if ("utcHours" in rule) return rule.utcHours === 12 ? "00:00 · 12:00 UTC" : "00:00 UTC";
  if (rule.local) return "1 Vote Coin / 24 h";
  return c.every + " " + (rule.hours === 1.5 ? "1 h 30 min" : rule.hours + " h");
}
type Site = typeof voteDirectory[number];

type CardProps = {
  site: Site;
  index: number;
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
const VoteCard = memo(function VoteCard({site,index,c,accessToken,next,seconds,confirmed,hidden,onReceipt,onBlocked}:CardProps) {
  const { refreshSession } = useAuth();
  const [action, setAction] = useState<"idle"|"saving"|"failed"|"session">("idle");
  const pending = useRef<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const tab = useRef<ReturnType<typeof reserveVoteTab>>(null);
  const waiting = !!next && seconds > 0;
  const saving = action === "saving";
  const failed = !waiting && (action === "failed" || action === "session");
  const login = site.key === "serverlist101" || site.key === "wowservers";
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
      onClick={click} aria-label={`${c.open} ${site.name} · ${label}${login ? " · " + c.login : ""}`}
      aria-describedby={waiting ? `vote-countdown-${site.key}` : failed ? `vote-error-${site.key}` : undefined}>
      <span className={styles.providerMark} aria-hidden="true">{marks[site.key]}</span>
      <span className={styles.provider}><strong>{site.name}</strong><small>{interval(site.key, c)}</small>
        {login && <small className={styles.login}>{c.login}</small>}
      </span>
      <span className={styles.index}>{String(index+1).padStart(2,"0")}</span>
      <span className={styles.cardBottom}>
        {waiting ? <span className={styles.countdown} id={`vote-countdown-${site.key}`}>
          <Clock size={17}/><span><small>{c.wait}</small><time dateTime={`PT${seconds}S`}>{formatVoteCountdown(seconds)}</time></span>
        </span> : <span aria-live="polite"><Coins size={15}/>{saving ? c.saving : failed ? c.retry : confirmed ? c.point : c.check}</span>}
        {!saving && <b>{waiting ? c.locked : c.newTab}{waiting ? <CheckCircle size={17} weight="fill"/> : <ArrowUpRight size={17}/>}</b>}
      </span>
    </button>
    {failed && <p className={styles.failure} role="status" id={`vote-error-${site.key}`}>{c.failed}</p>}
    {waiting && site.key === "gtop100" && <p className={styles.hint}>{c.gtop}</p>}
  </div>;
});

export function VotingDirectory({accessToken}:{accessToken:string}) {
  const { refreshSession } = useAuth();
  const {i18n} = useTranslation(), language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language), c = copy[language];
  const [blocked,setBlocked] = useState<Site["key"]|null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(0);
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
  const normalized = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const search = normalized(query);
  const state = new Map(summary?.providers.map(p => [p.key, p.nextVoteAt]));
  const canFilter = !!summary && wallet.status !== "unavailable";
  const active = canFilter ? filter : 0;
  const cards = voteDirectory.map(site => {
    const next = state.get(site.key) ?? null;
    const seconds = remaining(next);
    const match = normalized(site.name).includes(search);
    return {site, next, seconds, match, status: seconds > 0 ? 2 : 1};
  });
  const counts = [0, 0, 0];
  for (const card of cards) if (card.match) {
    counts[0]++;
    counts[card.status]++;
  }
  return <section id="votos" className={styles.directory} aria-labelledby="vote-directory-title">
    <nav className={styles.breadcrumb} aria-label={c.voting}><Link href="/cuenta">{c.home}</Link><span>/</span><span>{c.voting}</span></nav>
    <header className={styles.heading} data-reveal="0">
      <p className={styles.kicker}><Sparkle size={15} weight="fill" aria-hidden/> BLACKOUT · {c.support}</p>
      <h1 id="vote-directory-title">{c.title}<br/><em>{c.accent}</em></h1>
      <p className={styles.intro}>{c.intro}</p>
    </header>
    <div className={styles.layout}>
      <VoteWallet language={language} summary={summary} remaining={remaining} status={statusText}
        busy={wallet.status === "loading"} failed={wallet.status === "unavailable"} onRefresh={refresh}
        blocked={blocked} onOpen={()=>setBlocked(null)}/>
      <div className={styles.destinations}>
        <h2 className={styles.sectionHeading} id="vote-sites-title"><span>{siteCount}</span> {siteCount === 1 ? c.site : c.sites}</h2>
        <p className={styles.how}>{c.how}</p>
        <p className={styles.timerNote}><Clock size={16} aria-hidden/>{c.timer}</p>
        <div className={styles.tools}>
          <div className={styles.search}>
            <MagnifyingGlass size={19} aria-hidden/>
            <input type="text" autoComplete="off" maxLength={70} value={query} aria-label={c.search} placeholder={c.search}
              onChange={event => setQuery(event.target.value)} />
            {query && <button type="button" aria-label={c.clear} onClick={() => {setQuery(""); setFilter(0);}}><X size={18}/></button>}
          </div>
          <div className={styles.filters} role="group" aria-labelledby="vote-sites-title">
            {c.filters.map((name, i) => <button key={i} type="button" aria-pressed={i === active}
              disabled={i > 0 && !canFilter} onClick={() => setFilter(i)}>
              {name} <span>{i === 0 || canFilter ? counts[i] : "–"}</span>
            </button>)}
          </div>
        </div>
        {!counts[active] && <p role="status" className={styles.empty}>{c.none} <button type="button"
          onClick={() => {setQuery(""); setFilter(0);}}>{c.clear}</button></p>}
        <div className={styles.grid}>{cards.map(({site, next, seconds, match, status}, index) =>
          <VoteCard key={site.key} site={site} index={index} c={c} accessToken={accessToken}
            hidden={!match || (active !== 0 && active !== status)} next={next} seconds={seconds}
            confirmed={canFilter && seconds === 0} onReceipt={wallet.updateSummary} onBlocked={setBlocked}/>)}</div>
        <details className={styles.rules}><summary>{c.intervals}</summary><p>{c.rulesNote}</p>
          <ul>{voteDirectory.map(site => <li key={site.key}>
            <a href={voteCooldowns[site.key].source} target="_blank" rel="noopener noreferrer">{site.name}<ArrowUpRight size={12}/></a>
            <span>{interval(site.key, c, true)}</span>
          </li>)}</ul>
        </details>
        <LeaderboardLink votes/>
        <VoteCoinsHistory summary={summary} language={language}/>
      </div>
    </div><p className={styles.footer}><Sparkle size={14}/>{c.foot}<Sparkle size={14}/></p>
  </section>;
}
