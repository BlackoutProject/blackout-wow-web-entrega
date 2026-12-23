"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Coins, Heart, Clock, CheckCircle, Sparkle } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import { voteDirectory, type VoteClickSummary } from "@/lib/voting/directory";
import { reserveVoteTab } from "@/lib/voting/vote-tab";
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
    how:"Completa el voto en la página que se abre. Solo recibirás 1 Vote Coin cuando el sitio confirme tu voto.",
    timer:"Los sitios sin recompensa permiten apoyar al reino, pero no confirman votos a Blackout.",
    home:"Mi cuenta", voting:"Votación", newTab:"Votar", open:"Votar en", foot:"Blackout crece con su comunidad.",
    loading:"Consultando tus Vote Coins…", saving:"Abriendo…",
    opening:"Abriendo", saved:"Termina de votar en el sitio para que pueda confirmar tu voto.",
    slow:"La página tarda en responder", back:"Volver a Blackout", profile:"Ver ficha del servidor",
    gtop:"Espera unos segundos a que GTop100 active el botón «Vote».",
    failed:"No se pudo iniciar el voto. Actualiza el saldo e inténtalo de nuevo.", retry:"Reintentar", reopen:"Volver a abrir", check:"Sin recompensa",
    point:"+1 Vote Coin", wait:"Próxima moneda en", checking:"Por confirmar", locked:"Recibida", unavailable:"Solo se puede verificar una cuenta a la vez en esta red. Inténtalo más tarde.",
    monthly:"1 al mes", monthlyNote:"Nuevo voto el día 1 a las 00:00 UTC", every:"Cada", rules:"Plazos de los directorios", rulesNote:"Dispones de 30 minutos para completar el voto. El reloj comienza al recibir la confirmación. En GamesTop200, vuelve con la misma conexión y actualiza el saldo.",
  },
  en: {
    title:"Your vote.", accent:"Our realm.", intro:"Help more players discover Blackout.",
    support:"VOTING · COMMUNITY", site:"voting site", sites:"voting sites",
    how:"Finish voting on the page that opens. You’ll get 1 Vote Coin only after the site confirms your vote.",
    timer:"Sites without rewards let you support the realm but don’t confirm votes to Blackout.",
    home:"My account", voting:"Voting", newTab:"Vote", open:"Vote on", foot:"Blackout grows with its community.",
    loading:"Loading your Vote Coins…", saving:"Opening…",
    opening:"Opening", saved:"Finish voting on the site so it can confirm your vote.",
    slow:"This site is taking a while to respond", back:"Back to Blackout", profile:"View server listing",
    gtop:"Wait a few seconds for GTop100 to enable the Vote button.",
    failed:"Couldn’t start the vote. Refresh your balance and try again.", retry:"Retry", reopen:"Reopen site", check:"No reward",
    point:"+1 Vote Coin", wait:"Next coin in", checking:"Pending", locked:"Credited", unavailable:"Only one account can be verified at a time on this network. Please try later.",
    monthly:"1 per month", monthlyNote:"Next vote on the 1st at 00:00 UTC", every:"Every", rules:"Directory intervals", rulesNote:"You have 30 minutes to finish voting. The timer starts on confirmation. For GamesTop200, return on the same connection and refresh your balance.",
  },
  pt: {
    title:"Seu voto.", accent:"Nosso reino.", intro:"Ajude mais jogadores a descobrir Blackout.",
    support:"VOTAÇÃO · COMUNIDADE", site:"site para votar", sites:"sites para votar",
    how:"Conclua o voto na página que abrir. Você só recebe 1 Vote Coin quando o site confirmar o voto.",
    timer:"Sites sem recompensa permitem apoiar o reino, mas não confirmam votos para o Blackout.",
    home:"Minha conta", voting:"Votação", newTab:"Votar", open:"Votar em", foot:"Blackout cresce com sua comunidade.",
    loading:"Carregando seus Vote Coins…", saving:"Abrindo…",
    opening:"Abrindo", saved:"Conclua o voto no site para que ele possa confirmá-lo.",
    slow:"O site está demorando para responder", back:"Voltar ao Blackout", profile:"Ver página do servidor",
    gtop:"Aguarde alguns segundos até o GTop100 ativar o botão Vote.",
    failed:"Não foi possível iniciar o voto. Atualize o saldo e tente novamente.", retry:"Tentar de novo", reopen:"Reabrir site", check:"Sem recompensa",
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
  verifiable: boolean;
  pending: boolean;
  loading: boolean;
  onRefresh: () => void;
  onReceipt: (data: VoteClickSummary) => void;
  onBlocked: (link: {key:Site["key"]; url:string} | null) => void;
};

function VoteCard({site,index,c,accessToken,next,seconds,verifiable,pending,loading,onRefresh,onReceipt,onBlocked}:CardProps) {
  const { refreshSession } = useAuth();
  const [action, setAction] = useState<"idle"|"saving"|"failed"|"session"|"network">("idle");
  const request = useRef<AbortController | null>(null);
  const tab = useRef<ReturnType<typeof reserveVoteTab>>(null);
  const waiting = verifiable && !!next && seconds > 0;
  const saving = action === "saving";
  const failed = !waiting && (action === "failed" || action === "session" || action === "network");
  const rule = voteCooldowns[site.key];
  const label = waiting ? c.locked : saving ? c.saving : failed ? c.retry : loading ? "…" : pending ? c.checking : verifiable ? c.point : c.check;

  useEffect(() => () => {
    request.current?.abort();
    tab.current?.close();
  }, []);
  async function click() {
    if (!accessToken || loading || waiting || request.current) return;
    onBlocked(null);
    if (!verifiable) {
      const popup = reserveVoteTab(site, { ...c, saved: c.check });
      if (!popup?.open()) onBlocked({ key: site.key, url: site.url });
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setAction("saving");
    try {
      try {
        tab.current = reserveVoteTab(site, c);
      } catch {
        tab.current?.close();
        tab.current = null;
      }
      const data = await startVoteLink(accessToken, site.key, controller.signal);
      if (controller.signal.aborted) return;
      onReceipt(data.summary);
      setAction("idle");
      try {
        if (!tab.current?.open(data.url)) onBlocked({ key: site.key, url: data.url });
      } catch {
        tab.current?.close();
        onBlocked({ key: site.key, url: data.url });
      }
    } catch (error) {
      tab.current?.close();
      if (controller.signal.aborted) return;
      const code = error instanceof VoteCoinsRequestError ? error.message : "temporarily_unavailable";
      if (code === "cooldown" || code === "provider_unavailable") onRefresh();
      if (code === "session_expired") {
        await refreshSession(accessToken);
        // Never replay a click across sessions. A new token remounts this directory.
      }
      if (!controller.signal.aborted) setAction(
        code === "network_pending" ? "network" : code === "session_expired" ? "session" : "failed"
      );
    } finally {
      tab.current = null;
      request.current = null;
    }
  }

  return <div className={styles.tile} data-reveal={index % 2}>
    <button type="button" data-provider={site.key} data-cooldown={waiting} disabled={waiting || loading || saving}
      onClick={click} aria-label={`${c.open} ${site.name} · ${label}`}
      aria-describedby={waiting ? `vote-countdown-${site.key}` : failed ? `vote-error-${site.key}` : undefined}>
      <span className={styles.providerMark} aria-hidden="true">{marks[site.key]}</span>
      <span className={styles.provider}><strong>{site.name}</strong><small>{"hours" in rule ? `${c.every} ${rule.hours} h` : c.monthly}</small></span>
      <span className={styles.index}>{String(index+1).padStart(2,"0")}</span>
      <span className={styles.cardBottom}>
        {waiting ? <span className={styles.countdown} id={`vote-countdown-${site.key}`}>
          <Clock size={17}/><span><small>{c.wait}</small><time dateTime={`PT${seconds}S`}>{formatVoteCountdown(seconds)}</time></span>
        </span> : <span aria-live="polite">{verifiable ? <Coins size={15}/> : <Heart size={15}/>}{label}</span>}
        {!saving && <b>{waiting ? c.locked : pending ? c.reopen : c.newTab}{waiting ? <CheckCircle size={17} weight="fill"/> : <ArrowUpRight size={17}/>}</b>}
      </span>
    </button>
    {failed && <p className={styles.failure} role="status" id={`vote-error-${site.key}`}>{action === "network" ? c.unavailable : c.failed}</p>}
    {pending && site.key === "gtop100" && <p className={styles.hint}>{c.gtop}</p>}
    {waiting && <a className={styles.reopen} href={site.url} target="_blank" rel="noopener noreferrer"
      aria-label={`${c.reopen} · ${site.name}`}>
      {c.reopen} <ArrowUpRight size={16} aria-hidden="true"/>
    </a>}
    {waiting && site.url !== site.listing &&
      <a className={styles.profile} href={site.listing} target="_blank" rel="noopener noreferrer"
        aria-label={`${c.profile} · ${site.name}`}>{c.profile} <ArrowUpRight size={14}/></a>}
  </div>;
}

export function VotingDirectory({accessToken}:{accessToken:string}) {
  const { refreshSession } = useAuth();
  const {i18n} = useTranslation(), language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language), c = copy[language];
  const [blocked,setBlocked] = useState<{key:Site["key"];url:string}|null>(null);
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
      next={next} seconds={remaining(next)} verifiable={availability?.verifiable === true}
      loading={ !summary && wallet.status === "loading" } pending={remaining(availability?.pendingUntil ?? null) > 0}
      onRefresh={refresh}
      onReceipt={wallet.updateSummary} onBlocked={setBlocked}/>;
  }

  const siteCount: number = voteDirectory.length;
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
        <div className={styles.grid}>{voteDirectory.map(renderCard)}</div>
        <details className={styles.rules}><summary>{c.rules}</summary><p>{c.rulesNote}</p><ul>{voteDirectory.map(site => {const rule=voteCooldowns[site.key]; return <li key={site.key}><a href={rule.source} target="_blank" rel="noopener noreferrer">{site.name}<ArrowUpRight size={12}/></a><span>{"hours" in rule ? `${rule.hours} h` : c.monthlyNote}</span></li>;})}</ul></details>
        <LeaderboardLink votes/>
        <VoteCoinsHistory summary={summary} language={language}/>
      </div>
    </div><p className={styles.footer}><Sparkle size={14}/>{c.foot}<Sparkle size={14}/></p>
  </section>;
}
