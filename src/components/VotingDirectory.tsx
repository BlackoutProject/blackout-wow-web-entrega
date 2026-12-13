"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Coins, Clock, GlobeHemisphereWest, CheckCircle, Sparkle, WarningCircle } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import { newVoteRequestId, slowDirectories, voteDirectory, type VoteClickSummary } from "@/lib/voting/directory";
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
    title:"Tu voto.", accent:"Nuestro reino.", intro:"Haz que más jugadores descubran Blackout. Elige un directorio y lleva al reino un puesto más arriba.",
    support:"VOTACIÓN · COMUNIDAD", destinations:"Dónde votar", choose:"Elige tu próximo destino",
    how:"Cada clic disponible suma 1 Vote Coin. Vota en la página que se abre. Puedes volver a abrirla mientras esperas el próximo punto.",
    home:"Mi cuenta", voting:"Votación", newTab:"Votar", open:"Votar en", directories:"directorios", foot:"Blackout crece con su comunidad.",
    loading:"Consultando tus Vote Coins…", saving:"Guardando tu Vote Coin…",
    opening:"Abriendo", saved:"Tu Vote Coin ya está guardada. Puedes volver a Blackout y elegir otra página.",
    slow:"La página tarda en responder", back:"Volver a Blackout", profile:"Ver ficha del servidor",
    unstable:"Conexión intermitente", unstableNote:"Estas páginas pueden fallar en algunas redes. Si una no carga, prueba otro directorio. Puedes volver a intentarlo sin perder tu punto.",
    gtop:"Espera unos segundos a que GTop100 active el botón «Vote».",
    failed:"No pudimos confirmar el punto. Reintenta sin duplicarlo.", retry:"Reintentar", reopen:"Abrir página", once:"Sin otro punto", check:"Comprobar y votar",
    point:"+1 Vote Coin", wait:"Próximo punto en", checking:"Comprobando…", locked:"+1 guardado", unavailable:"No disponible",
    monthly:"1 al mes", monthlyNote:"Nuevo voto el día 1 a las 00:00 UTC", every:"Cada", rules:"Plazos de los directorios", rulesNote:"El contador comienza al registrar tu clic aquí. Cada directorio valida el voto externo y puede aplicar límites por IP o cuenta.",
  },
  en: {
    title:"Your vote.", accent:"Our realm.", intro:"Help more players discover Blackout. Choose a directory and bring the realm one position higher.",
    support:"VOTING · COMMUNITY", destinations:"Where to vote", choose:"Choose your next destination",
    how:"Each eligible click earns 1 Vote Coin. Vote on the site that opens. You can reopen it while you wait for the next coin.",
    home:"My account", voting:"Voting", newTab:"Vote", open:"Vote on", directories:"directories", foot:"Blackout grows with its community.",
    loading:"Loading your Vote Coins…", saving:"Saving your Vote Coin…",
    opening:"Opening", saved:"Your Vote Coin is saved. You can return to Blackout and choose another site.",
    slow:"This site is taking a while to respond", back:"Back to Blackout", profile:"View server listing",
    unstable:"Intermittent connection", unstableNote:"These sites may be unreachable on some networks. If one fails, try another directory. You can retry without losing your coin.",
    gtop:"Wait a few seconds for GTop100 to enable the Vote button.",
    failed:"We couldn’t confirm the coin. Retry without double counting.", retry:"Retry", reopen:"Open page", once:"No extra coin", check:"Check and vote",
    point:"+1 Vote Coin", wait:"Next coin in", checking:"Checking…", locked:"+1 credited", unavailable:"Unavailable",
    monthly:"1 per month", monthlyNote:"Next vote on the 1st at 00:00 UTC", every:"Every", rules:"Directory intervals", rulesNote:"The countdown starts when your click is recorded here. Each directory verifies the external vote and may apply IP or account limits.",
  },
  pt: {
    title:"Seu voto.", accent:"Nosso reino.", intro:"Ajude mais jogadores a descobrir Blackout. Escolha um diretório e leve o reino uma posição acima.",
    support:"VOTAÇÃO · COMUNIDADE", destinations:"Onde votar", choose:"Escolha seu próximo destino",
    how:"Cada clique disponível soma 1 Vote Coin. Vote no site que abrir. Você pode reabri-lo enquanto espera o próximo ponto.",
    home:"Minha conta", voting:"Votação", newTab:"Votar", open:"Votar em", directories:"diretórios", foot:"Blackout cresce com sua comunidade.",
    loading:"Carregando seus Vote Coins…", saving:"Salvando seu Vote Coin…",
    opening:"Abrindo", saved:"Seu Vote Coin já foi registrado. Você pode voltar ao Blackout e escolher outro site.",
    slow:"O site está demorando para responder", back:"Voltar ao Blackout", profile:"Ver página do servidor",
    unstable:"Conexão instável", unstableNote:"Estes sites podem falhar em algumas redes. Se um não abrir, tente outro diretório. Você pode tentar novamente sem perder seu ponto.",
    gtop:"Aguarde alguns segundos até o GTop100 ativar o botão Vote.",
    failed:"Não foi possível confirmar o ponto. Tente de novo sem duplicá-lo.", retry:"Tentar de novo", reopen:"Abrir página", once:"Sem outro ponto", check:"Verificar e votar",
    point:"+1 Vote Coin", wait:"Próximo ponto em", checking:"Verificando…", locked:"+1 recebido", unavailable:"Indisponível",
    monthly:"1 por mês", monthlyNote:"Novo voto no dia 1 às 00:00 UTC", every:"A cada", rules:"Prazos dos diretórios", rulesNote:"O contador começa quando seu clique é registrado aqui. Cada diretório valida o voto externo e pode aplicar limites por IP ou conta.",
  },
} as const;
const marks = {topg:"TG",gtop100:"G¹⁰⁰",gametop:"GT",ggserverlist:"GG",gamestop200:"G²⁰⁰",epictop100:"E",x100top:"X¹⁰⁰",topserver:"TS",privateserverindex:"PSI",privateserverhub:"PSH"};
type Site = typeof voteDirectory[number];
const primary = voteDirectory.filter(site => !slowDirectories.has(site.key));
const intermittent = voteDirectory.filter(site => slowDirectories.has(site.key));

type CardProps = {
  site: Site;
  index: number;
  c: typeof copy[keyof typeof copy];
  accessToken: string;
  next: string | null;
  seconds: number;
  confirmed: boolean;
  onReceipt: (data: VoteClickSummary) => void;
  onBlocked: (key: Site["key"]) => void;
};

// RequireAccount already verified the session. A balance request is informational.
// Each POST independently checks the session and this specific directory's timer.
function VoteCard({site,index,c,accessToken,next,seconds,confirmed,onReceipt,onBlocked}:CardProps) {
  const { refreshSession } = useAuth();
  const [action, setAction] = useState<"idle"|"saving"|"failed"|"session">("idle");
  const pending = useRef<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const tab = useRef<ReturnType<typeof reserveVoteTab>>(null);
  const waiting = !!next && seconds > 0;
  const saving = action === "saving";
  const failed = !waiting && (action === "failed" || action === "session");
  const rule = voteCooldowns[site.key];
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

  return <div className={styles.tile} data-reveal={index % 2}>
    <button type="button" data-provider={site.key} data-cooldown={waiting} disabled={waiting || saving}
      onClick={click} aria-label={`${c.open} ${site.name} · ${label}`}
      aria-describedby={waiting ? `vote-countdown-${site.key}` : failed ? `vote-error-${site.key}` : undefined}>
      <span className={styles.providerMark} aria-hidden="true">{marks[site.key]}</span>
      <span className={styles.provider}><strong>{site.name}</strong><small>{"hours" in rule ? `${c.every} ${rule.hours} h` : c.monthly}</small></span>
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
    {(waiting || action === "failed") && <a className={styles.reopen} href={site.url} target="_blank" rel="noopener noreferrer"
      aria-label={`${c.reopen} · ${site.name} · ${c.once}`}>
      <span>{c.reopen} <ArrowUpRight size={15}/></span><small>{c.once}</small>
    </a>}
    {(waiting || action === "failed") && site.url !== site.listing &&
      <a className={styles.profile} href={site.listing} target="_blank" rel="noopener noreferrer"
        aria-label={`${c.profile} · ${site.name}`}>{c.profile} <ArrowUpRight size={14}/></a>}
  </div>;
}

export function VotingDirectory({accessToken}:{accessToken:string}) {
  const { refreshSession } = useAuth();
  const {i18n} = useTranslation(), language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language), c = copy[language];
  const [blocked,setBlocked] = useState<Site["key"]|null>(null);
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

  function renderCard(site: Site, index: number) {
    const availability = summary?.providers.find(provider => provider.key === site.key);
    const next = availability?.nextVoteAt ?? null;
    return <VoteCard key={site.key} site={site} index={index} c={c} accessToken={accessToken}
      next={next} seconds={remaining(next)} confirmed={!!availability && wallet.status !== "unavailable" && !next}
      onReceipt={wallet.updateSummary} onBlocked={setBlocked}/>;
  }

  return <section id="votos" className={styles.directory} aria-labelledby="vote-directory-title">
    <nav className={styles.breadcrumb} aria-label={c.voting}><Link href="/cuenta">{c.home}</Link><span>/</span><span>{c.voting}</span></nav>
    <header className={styles.heading} data-reveal="0"><p className={styles.kicker}><Sparkle size={15} weight="fill"/> BLACKOUT · {c.support}</p><h1 id="vote-directory-title">{c.title}<br/><em>{c.accent}</em></h1><p className={styles.intro}>{c.intro}</p><div className={styles.heroMeta}><span><GlobeHemisphereWest size={18}/>{voteDirectory.length} {c.directories}</span><span><Coins size={18}/>Vote Coins</span></div></header>
    <div className={styles.layout}>
      <VoteWallet language={language} summary={summary} remaining={remaining} status={statusText}
        busy={wallet.status === "loading"} failed={wallet.status === "unavailable"} onRefresh={refresh}
        blocked={blocked} onOpen={()=>setBlocked(null)}/>
      <div className={styles.destinations}><div className={styles.sectionHeading}><div><p className={styles.kicker}>{c.destinations}</p><h2>{c.choose}</h2></div><span>{String(voteDirectory.length).padStart(2,"0")}</span></div>
        <p className={styles.how}>{c.how}</p>
        <div className={styles.grid}>{primary.map(renderCard)}</div>
        {intermittent.length > 0 && <section aria-labelledby="slow-directories">
          <div className={styles.warning}>
            <WarningCircle size={23} weight="duotone" aria-hidden="true"/>
            <div><h3 id="slow-directories">{c.unstable}</h3><p>{c.unstableNote}</p></div>
          </div>
          <div className={styles.grid}>{intermittent.map((site,i) => renderCard(site,primary.length + i))}</div>
        </section>}
        <details className={styles.rules}><summary>{c.rules}</summary><p>{c.rulesNote}</p><ul>{voteDirectory.map(site => {const rule=voteCooldowns[site.key]; return <li key={site.key}><a href={rule.source} target="_blank" rel="noopener noreferrer">{site.name}<ArrowUpRight size={12}/></a><span>{"hours" in rule ? `${rule.hours} h` : c.monthlyNote}</span></li>;})}</ul></details>
        <LeaderboardLink votes/>
        <VoteCoinsHistory summary={summary} language={language}/>
      </div>
    </div><p className={styles.footer}><Sparkle size={14}/>{c.foot}<Sparkle size={14}/></p>
  </section>;
}
