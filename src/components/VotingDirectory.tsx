"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Coins, Heart, Clock, ArrowClockwise, Sparkle } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import { voteDirectory, type VoteClickSummary } from "@/lib/voting/directory";
import { voteCooldowns } from "@/lib/voting/cooldowns";
import { startVoteLink, useVoteCoins, VoteCoinsRequestError } from "@/lib/voting/use-vote-coins";
import { formatVoteCountdown, useVoteClock } from "@/lib/voting/use-vote-clock";
import { voteWalletError } from "@/lib/voting/wallet-copy";
import { VoteCoinsHistory } from "./VoteCoinsPanel";
import { VoteWallet } from "./VoteWallet";
import { LeaderboardLink } from "./armory/LeaderboardLink";
import { useAuth } from "@/context/AuthContext";
import styles from "./VotingDirectory.module.css";

const copy = {
  es: {
    title:"Tu voto.", accent:"Nuestro reino.", intro:"Ayuda a más jugadores a descubrir Blackout.",
    support:"VOTACIÓN · COMUNIDAD", site:"sitio para votar", sites:"sitios para votar",
    how:"Completa el voto en el sitio que elijas. Los votos sin puntos apoyan al reino y no cambian tu saldo.",
    timer:"Busca +1 Vote Coin. La moneda se suma cuando el sitio confirma tu voto.", looking:"Verificando puntos…", unknown:"Puntos no disponibles",
    supportOnly:"Este sitio no confirma votos a Blackout. Tu saldo no cambiará.",
    check:"Sin puntos", here:"Abrir en esta pestaña", verify:"Ya voté · Comprobar",
    failed:"No se pudo preparar la recompensa. Puedes abrir el sitio para votar o reintentar la verificación.", saving:"Preparando…",
    home:"Mi cuenta", voting:"Votación", newTab:"Votar", open:"Votar en", foot:"Blackout crece con su comunidad.",
    loading:"Consultando tus Vote Coins…", profile:"Ver ficha del servidor",
    gtop:"Espera unos segundos a que GTop100 active el botón «Vote».",
    retry:"Reintentar", reopen:"Volver a abrir",
    point:"+1 Vote Coin", wait:"Próxima moneda en", checking:"Por confirmar", locked:"Recibida", unavailable:"Solo se puede verificar una cuenta a la vez en esta red. Inténtalo más tarde.",
    monthly:"1 al mes", monthlyNote:"Nuevo voto el día 1 a las 00:00 UTC", every:"Cada", rules:"Plazos de los directorios", rulesNote:"Dispones de 30 minutos para completar el voto. El reloj comienza al recibir la confirmación. En GamesTop200, vuelve con la misma conexión y actualiza el saldo.",
  },
  en: {
    title:"Your vote.", accent:"Our realm.", intro:"Help more players discover Blackout.",
    support:"VOTING · COMMUNITY", site:"voting site", sites:"voting sites",
    how:"Finish voting on the site you choose. Votes without points support the realm and leave your balance unchanged.",
    timer:"Look for +1 Vote Coin. You earn it when the site confirms your vote.", looking:"Checking rewards…", unknown:"Rewards unavailable",
    supportOnly:"This site doesn’t confirm votes to Blackout. Your balance won’t change.",
    check:"No points", here:"Open in this tab", verify:"I voted · Check",
    failed:"We couldn’t set up the reward. You can still open the site to vote or retry verification.", saving:"Preparing…",
    home:"My account", voting:"Voting", newTab:"Vote", open:"Vote on", foot:"Blackout grows with its community.",
    loading:"Loading your Vote Coins…", profile:"View server listing",
    gtop:"Wait a few seconds for GTop100 to enable the Vote button.",
    retry:"Retry", reopen:"Reopen site",
    point:"+1 Vote Coin", wait:"Next coin in", checking:"Pending", locked:"Credited", unavailable:"Only one account can be verified at a time on this network. Please try later.",
    monthly:"1 per month", monthlyNote:"Next vote on the 1st at 00:00 UTC", every:"Every", rules:"Directory intervals", rulesNote:"You have 30 minutes to finish voting. The timer starts on confirmation. For GamesTop200, return on the same connection and refresh your balance.",
  },
  pt: {
    title:"Seu voto.", accent:"Nosso reino.", intro:"Ajude mais jogadores a descobrir Blackout.",
    support:"VOTAÇÃO · COMUNIDADE", site:"site para votar", sites:"sites para votar",
    how:"Conclua o voto no site escolhido. Votos sem pontos apoiam o reino e não alteram seu saldo.",
    timer:"Procure +1 Vote Coin. Você ganha a moeda quando o site confirma seu voto.", looking:"Verificando pontos…", unknown:"Pontos indisponíveis",
    supportOnly:"Este site não confirma votos para o Blackout. Seu saldo não mudará.",
    check:"Sem pontos", here:"Abrir nesta aba", verify:"Já votei · Verificar",
    failed:"Não foi possível preparar a recompensa. Você ainda pode abrir o site para votar ou tentar a verificação de novo.", saving:"Preparando…",
    home:"Minha conta", voting:"Votação", newTab:"Votar", open:"Votar em", foot:"Blackout cresce com sua comunidade.",
    loading:"Carregando seus Vote Coins…", profile:"Ver página do servidor",
    gtop:"Aguarde alguns segundos até o GTop100 ativar o botão Vote.",
    retry:"Tentar de novo", reopen:"Reabrir site",
    point:"+1 Vote Coin", wait:"Próxima moeda em", checking:"Pendente", locked:"Recebida", unavailable:"Só é possível verificar uma conta por vez nesta rede. Tente mais tarde.",
    monthly:"1 por mês", monthlyNote:"Novo voto no dia 1 às 00:00 UTC", every:"A cada", rules:"Prazos dos diretórios", rulesNote:"Você tem 30 minutos para concluir o voto. O prazo começa na confirmação. No GamesTop200, volte pela mesma conexão e atualize o saldo.",
  },
} as const;
const marks = {topg:"TG",gtop100:"G¹⁰⁰",gametop:"GT",ggserverlist:"GG",gamestop200:"G²⁰⁰",epictop100:"E",x100top:"X¹⁰⁰",topserver:"TS",privateserverindex:"PSI",privateserverhub:"PSH",xtremetop100:"XT"};
type Site = typeof voteDirectory[number];

type CardProps = {
  site: Site;
  index: number;
  c: typeof copy[keyof typeof copy];
  accessToken: string;
  next: string | null;
  seconds: number;
  verifiable: boolean | undefined;
  pending: boolean;
  loading: boolean;
  onRefresh: () => void;
  onReceipt: (data: VoteClickSummary) => void;
};

function VoteCard({site,index,c,accessToken,next,seconds,verifiable,pending,loading,onRefresh,onReceipt}:CardProps) {
  const { refreshSession } = useAuth();
  const [action, setAction] = useState<"idle"|"saving"|"failed"|"session"|"network">("idle");
  const request = useRef<AbortController | null>(null);
  const [opened, setOpened] = useState(false);
  const waiting = verifiable && !!next && seconds > 0;
  const saving = action === "saving";
  const failed = !waiting && (action === "failed" || action === "session" || action === "network");
  const rule = voteCooldowns[site.key];
  const supportOnly = verifiable === false;
  const label = waiting ? c.locked : saving ? c.saving : failed ? c.retry : pending ? c.checking : verifiable ? c.point :
    supportOnly ? c.check : loading ? c.looking : c.unknown;
  // GamesTop200 checks the vote on return. Only callback sites need a
  // personalized URL before navigation, and only while a reward is possible.
  const trackedLink = verifiable && site.key !== "gamestop200" && !waiting;

  useEffect(() => () => request.current?.abort(), []);
  async function click(event: React.MouseEvent<HTMLAnchorElement>) {
    setOpened(true);
    if (waiting || !accessToken) return;
    if (trackedLink) event.preventDefault();
    if (request.current || (!trackedLink && (site.key !== "gamestop200" || pending))) return;
    const controller = new AbortController();
    request.current = controller;
    setAction("saving");
    try {
      const data = await startVoteLink(accessToken, site.key, controller.signal);
      if (controller.signal.aborted) return;
      onReceipt(data.summary);
      setAction("idle");
      if (trackedLink) window.location.assign(data.url);
    } catch (error) {
      if (controller.signal.aborted) return;
      const code = error instanceof VoteCoinsRequestError ? error.message : "temporarily_unavailable";
      if (code === "cooldown" || code === "provider_unavailable") onRefresh();
      if (code === "session_expired") await refreshSession(accessToken);
      if (!controller.signal.aborted) setAction(
        code === "network_pending" ? "network" : code === "session_expired" ? "session" : "failed"
      );
    } finally {
      request.current = null;
    }
  }

  return <div className={styles.tile} data-reveal={index % 2}>
    <a id={`vote-${site.key}`} className={styles.destination} data-provider={site.key}
      data-reward={verifiable ? "verified" : supportOnly ? "none" : "unknown"} data-cooldown={waiting}
      href={site.url} target={trackedLink ? "_self" : "_blank"} rel="noopener noreferrer"
      onClick={click} onAuxClick={event => { if (event.button === 1) void click(event); }} aria-label={`${c.open} ${site.name} · ${label}`}
      aria-describedby={waiting ? `vote-countdown-${site.key}` : failed ? `vote-error-${site.key}` : undefined}>
      <span className={styles.providerMark} aria-hidden="true">{marks[site.key]}</span>
      <span className={styles.provider}><strong>{site.name}</strong><small>{"hours" in rule ? `${c.every} ${rule.hours} h` : c.monthly}</small></span>
      <span className={styles.index}>{String(index+1).padStart(2,"0")}</span>
      <span className={styles.cardBottom}>
        {waiting ? <span className={styles.countdown} id={`vote-countdown-${site.key}`}>
          <Clock size={17}/><span><small>{c.wait}</small><time dateTime={`PT${seconds}S`}>{formatVoteCountdown(seconds)}</time></span>
        </span> : <span aria-live="polite">{verifiable ? <Coins size={15}/> : <Heart size={15}/>}{label}</span>}
        <b>{waiting || pending ? c.reopen : c.newTab}<ArrowUpRight size={17}/></b>
      </span>
    </a>
    {failed && <p className={styles.failure} role="status" id={`vote-error-${site.key}`}>{action === "network" ? c.unavailable : c.failed}</p>}
    {pending && !waiting && <button className={styles.reopen} type="button" onClick={onRefresh} disabled={loading}>
      <ArrowClockwise size={16}/>{loading ? c.loading : c.verify}
    </button>}
    {opened && supportOnly && <p role="status" className={styles.hint}>{c.supportOnly}</p>}
    {opened && site.key === "gtop100" && <p className={styles.hint}>{c.gtop}</p>}
    {opened && (!trackedLink || failed) && <a className={styles.profile} href={site.url} rel="noreferrer"
      aria-label={`${c.here} · ${site.name}`}>{c.here}<ArrowUpRight size={14}/></a>}
    {opened && site.url !== site.listing &&
      <a className={styles.profile} href={site.listing} target="_blank" rel="noopener noreferrer"
        aria-label={`${c.profile} · ${site.name}`}>{c.profile} <ArrowUpRight size={14}/></a>}
  </div>;
}

export function VotingDirectory({accessToken}:{accessToken:string}) {
  const { refreshSession } = useAuth();
  const {i18n} = useTranslation(), language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language), c = copy[language];
  const wallet = useVoteCoins(accessToken, refreshSession);
  const {summary,refresh} = wallet;
  const remaining = useVoteClock(summary);
  const checkedExpiry = useRef<VoteClickSummary|null>(null);
  const expired = !!summary?.providers.some(site => (site.nextVoteAt && remaining(site.nextVoteAt) === 0) || (site.pendingUntil && remaining(site.pendingUntil) === 0));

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
      next={next} seconds={remaining(next)} verifiable={availability ? availability.verifiable === true : undefined}
      loading={wallet.status === "loading"} pending={remaining(availability?.pendingUntil ?? null) > 0}
      onRefresh={refresh}
      onReceipt={wallet.updateSummary}/>;
  }

  const siteCount: number = voteDirectory.length;
  const hasRewards = summary?.providers.some(site => site.verifiable);
  return <section id="votos" className={styles.directory} aria-labelledby="vote-directory-title">
    <nav className={styles.breadcrumb} aria-label={c.voting}><Link href="/cuenta">{c.home}</Link><span>/</span><span>{c.voting}</span></nav>
    <header className={styles.heading} data-reveal="0">
      <p className={styles.kicker}><Sparkle size={15} weight="fill" aria-hidden/> BLACKOUT · {c.support}</p>
      <h1 id="vote-directory-title">{c.title}<br/><em>{c.accent}</em></h1>
      <p className={styles.intro}>{c.intro}</p>
    </header>
    <div className={styles.layout}>
      <VoteWallet language={language} summary={summary} remaining={remaining} status={statusText}
        busy={wallet.status === "loading"} failed={wallet.status === "unavailable"} onRefresh={refresh}/>
      <div className={styles.destinations}>
        <h2 className={styles.sectionHeading} id="vote-sites-title"><span>{siteCount}</span> {siteCount === 1 ? c.site : c.sites}</h2>
        <p className={styles.how}>{c.how}</p>
        <div className={styles.timerNote}>
          {hasRewards && <><Coins size={18} aria-hidden/><span>{c.timer}</span></>}
        </div>
        <div className={styles.grid}>{voteDirectory.map(renderCard)}</div>
        <details className={styles.rules}><summary>{c.rules}</summary><p>{c.rulesNote}</p><ul>{voteDirectory.map(site => {const rule=voteCooldowns[site.key]; return <li key={site.key}><a href={rule.source} target="_blank" rel="noopener noreferrer">{site.name}<ArrowUpRight size={12}/></a><span>{"hours" in rule ? `${rule.hours} h` : c.monthlyNote}</span></li>;})}</ul></details>
        <LeaderboardLink votes/>
        <VoteCoinsHistory summary={summary} language={language}/>
      </div>
    </div><p className={styles.footer}><Sparkle size={14}/>{c.foot}<Sparkle size={14}/></p>
  </section>;
}
