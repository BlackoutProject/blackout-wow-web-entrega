"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CaretRight, CheckCircle, Clock, MagnifyingGlass, Trophy, X } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import { voteDirectory, type VoteClickSummary } from "@/lib/voting/directory";
import { useVerifiedVote } from "@/lib/voting/use-verified-vote";
import { voteCooldowns } from "@/lib/voting/cooldowns";
import { useVoteCoins } from "@/lib/voting/use-vote-coins";
import { formatVoteCountdown, useVoteClock } from "@/lib/voting/use-vote-clock";
import { queueCopy, voteWalletError } from "@/lib/voting/wallet-copy";
import { VoteWallet } from "./VoteWallet";
import { VotePodium } from "./VotePodium";
import { useAuth } from "@/context/AuthContext";
import styles from "./VotingDirectory.module.css";

const copy = {
  es: {
    support:"Sin recompensa", vote:"Votar", expired:"El enlace caducó. Vuelve a abrir el sitio para votar.", unconfirmed:"Esperando la confirmación del sitio. Si ya votaste, comprueba el resultado.",
    filters: ["Todos", "Disponibles", "En espera"], search: "Buscar sitio", none: "No hay sitios con estos filtros.",
    clear: "Mostrar todos", intervals: "Cuándo puedes volver a votar",
    title:"Vota por", site:"sitio para votar", sites:"sitios para votar",
    intro:"Apoya al servidor y gana Vote Tokens que podrás canjear por objetos exclusivos.",
    rank:"Top 10 de votos",
    home:"Mi cuenta", voting:"Votación", newTab:"Abrir", checking:"Comprobando…", daily:"Un voto al día", open:"Votar en",
    loading:"Consultando tus Vote Tokens…", saving:"Preparando la votación…",
    opening:"Abriendo", saved:"Ya tienes tu Vote Token. Puedes volver a Blackout y elegir otro sitio.",
    slow:"La página tarda en responder", back:"Volver a Blackout", profile:"Ver ficha del servidor",
    failed:"No pudimos confirmar el Vote Token. Puedes reintentar sin duplicarlo.", retry:"Reintentar", check:"Comprobar",
    point:"+1 Vote Token", wait:"Próximo token en", locked:"Recibido",
    every:"Cada", rulesNote:"Cada sitio tiene su propio tiempo de espera. El reloj comienza cuando recibes el Vote Token.",
  },
  en: {
    support:"No reward", vote:"Vote", expired:"This link expired. Open the site again to vote.", unconfirmed:"Waiting for confirmation. If you’ve voted, check the result.",
    filters: ["All", "Available", "On cooldown"], search: "Search sites", none: "No sites match these filters.",
    clear: "Show all", intervals: "When you can vote again",
    title:"Vote for", site:"voting site", sites:"voting sites",
    intro:"Support the server and earn Vote Tokens you’ll be able to trade for exclusive items.",
    rank:"Top 10 voters",
    home:"My account", voting:"Voting", newTab:"Open", checking:"Checking…", daily:"One vote a day", open:"Vote on",
    loading:"Loading your Vote Tokens…", saving:"Preparing your vote…",
    opening:"Opening", saved:"Your Vote Token is saved. You can return to Blackout and choose another site.",
    slow:"This site is taking a while to respond", back:"Back to Blackout", profile:"View server listing",
    failed:"We couldn’t confirm your Vote Token. You can retry without double counting.", retry:"Retry", check:"Check",
    point:"+1 Vote Token", wait:"Next token in", locked:"Credited",
    every:"Every", rulesNote:"Each site has its own cooldown. The timer starts when you receive your Vote Token.",
  },
  pt: {
    support:"Sem recompensa", vote:"Votar", expired:"O link expirou. Abra o site novamente para votar.", unconfirmed:"Aguardando confirmação. Se já votou, verifique o resultado.",
    filters: ["Todos", "Disponíveis", "Em espera"], search: "Buscar site", none: "Nenhum site corresponde aos filtros.",
    clear: "Mostrar todos", intervals: "Quando você pode votar novamente",
    title:"Vote no", site:"site para votar", sites:"sites para votar",
    intro:"Apoie o servidor e ganhe Vote Tokens que você poderá trocar por itens exclusivos.",
    rank:"Top 10 de votos",
    home:"Minha conta", voting:"Votação", newTab:"Abrir", checking:"Verificando…", daily:"Um voto por dia", open:"Votar em",
    loading:"Carregando seus Vote Tokens…", saving:"Preparando a votação…",
    opening:"Abrindo", saved:"Seu Vote Token já foi registrado. Você pode voltar ao Blackout e escolher outro site.",
    slow:"O site está demorando para responder", back:"Voltar ao Blackout", profile:"Ver página do servidor",
    failed:"Não foi possível confirmar o Vote Token. Tente de novo sem duplicá-lo.", retry:"Tentar de novo", check:"Verificar",
    point:"+1 Vote Token", wait:"Próximo token em", locked:"Recebido",
    every:"A cada", rulesNote:"Cada site tem seu próprio intervalo. A contagem começa quando você recebe o Vote Token.",
  },
  ru: {
    support:"Без награды", vote:"Голосовать", expired:"Ссылка устарела. Снова открой сайт для голосования.", unconfirmed:"Ждём подтверждения сайта. Если ты уже проголосовал, проверь результат.",
    filters: ["Все", "Доступно", "Ожидание"], search: "Найти сайт", none: "Нет подходящих сайтов.",
    clear: "Показать все", intervals: "Когда можно голосовать снова",
    title:"Голосовать за", site:"сайт для голосования", sites:"сайтов для голосования",
    intro:"Поддержи сервер и получай Vote Tokens. Позже их можно будет обменять на эксклюзивные предметы.",
    rank:"Топ-10 по голосам",
    home:"Мой аккаунт", voting:"Голосование", newTab:"Открыть", checking:"Проверяем…", daily:"Один голос в день", open:"Голосовать на",
    loading:"Загрузка баланса…", saving:"Готовим ссылку…",
    opening:"Открываем", saved:"Vote Token начислен. Вернись в Blackout, чтобы выбрать другой сайт.",
    slow:"Сайт долго не отвечает", back:"Вернуться в Blackout", profile:"Страница сервера",
    failed:"Начисление Vote Token не подтверждено. Повторная попытка не добавит лишний токен.", retry:"Повторить", check:"Проверить",
    point:"+1 Vote Token", wait:"До токена", locked:"Начислено",
    every:"Каждые", rulesNote:"У каждого сайта свой интервал. Отсчёт начинается после начисления Vote Token.",
  },
  it: {
    support:"Nessun premio", vote:"Vota", expired:"Il link è scaduto. Riapri il sito per votare.", unconfirmed:"In attesa di conferma. Se hai già votato, verifica il risultato.",
    filters: ["Tutti", "Disponibili", "In attesa"], search: "Cerca un sito", none: "Nessun sito corrisponde ai filtri.",
    clear: "Mostra tutti", intervals: "Quando puoi votare di nuovo",
    title:"Vota per", site:"sito di voto", sites:"siti di voto",
    intro:"Sostieni il server e guadagna Vote Tokens che potrai scambiare con oggetti esclusivi.",
    rank:"I 10 utenti più attivi",
    home:"Il mio account", voting:"Votazione", newTab:"Apri", checking:"Verifica…", daily:"Un voto al giorno", open:"Vota su",
    loading:"Caricamento dei Vote Tokens…", saving:"Preparazione del voto…",
    opening:"Apertura", saved:"Vote Token accreditato. Torna su Blackout e scegli un altro sito.",
    slow:"Il sito tarda a rispondere", back:"Torna a Blackout", profile:"Scheda del server",
    failed:"Accredito del Vote Token non confermato. Puoi riprovare senza duplicarlo.", retry:"Riprova", check:"Verifica",
    point:"+1 Vote Token", wait:"Prossimo token tra", locked:"Accreditato",
    every:"Ogni", rulesNote:"Ogni sito ha il suo tempo di attesa. Il conto alla rovescia inizia quando ricevi il Vote Token.",
  },
  de: {
    support:"Keine Belohnung", vote:"Abstimmen", expired:"Der Link ist abgelaufen. Öffne die Seite erneut, um abzustimmen.", unconfirmed:"Warte auf Bestätigung. Hast du schon abgestimmt? Prüfe das Ergebnis.",
    filters: ["Alle", "Verfügbar", "Wartezeit"], search: "Seiten suchen", none: "Keine passenden Seiten gefunden.",
    clear: "Alle anzeigen", intervals: "Wann du wieder abstimmen kannst",
    title:"Stimme für", site:"Abstimmungsseite", sites:"Abstimmungsseiten",
    intro:"Unterstütze den Server und sammle Vote Tokens. Später kannst du sie gegen exklusive Gegenstände eintauschen.",
    rank:"Top 10 nach Stimmen",
    home:"Mein Konto", voting:"Abstimmung", newTab:"Öffnen", checking:"Prüfung…", daily:"Eine Stimme pro Tag", open:"Abstimmen auf",
    loading:"Vote Tokens werden geladen…", saving:"Abstimmung wird vorbereitet…",
    opening:"Öffne", saved:"Dein Vote Token wurde gutgeschrieben. Auf Blackout kannst du eine weitere Seite auswählen.",
    slow:"Diese Seite antwortet langsam", back:"Zurück zu Blackout", profile:"Servereintrag ansehen",
    failed:"Die Gutschrift des Vote Tokens konnte nicht bestätigt werden. Du kannst es ohne doppelte Gutschrift erneut versuchen.", retry:"Wiederholen", check:"Prüfen",
    point:"+1 Vote Token", wait:"Nächster Token in", locked:"Gutgeschrieben",
    every:"Alle", rulesNote:"Jede Seite hat eine eigene Wartezeit. Der Countdown beginnt, sobald du deinen Vote Token erhältst.",
  },
  fr: {
    support:"Sans récompense", vote:"Voter", expired:"Ce lien a expiré. Rouvre le site pour voter.", unconfirmed:"En attente de confirmation. Si tu as voté, vérifie le résultat.",
    filters: ["Tous", "Disponibles", "En attente"], search: "Rechercher un site", none: "Aucun site ne correspond à ces filtres.",
    clear: "Tout afficher", intervals: "Quand voter à nouveau",
    title:"Vote pour", site:"site de vote", sites:"sites de vote",
    intro:"Soutiens le serveur et gagne des Vote Tokens que tu pourras échanger contre des objets exclusifs.",
    rank:"Top 10 des votants",
    home:"Mon compte", voting:"Votes", newTab:"Ouvrir", checking:"Vérification…", daily:"Un vote par jour", open:"Voter sur",
    loading:"Chargement de tes Vote Tokens…", saving:"Préparation du vote…",
    opening:"Ouverture de", saved:"Ton Vote Token a été crédité. Tu peux revenir sur Blackout et choisir un autre site.",
    slow:"Ce site tarde à répondre", back:"Retour à Blackout", profile:"Voir la fiche du serveur",
    failed:"Impossible de confirmer le Vote Token. Tu peux réessayer sans risque de doublon.", retry:"Réessayer", check:"Vérifier",
    point:"+1 Vote Token", wait:"Prochain jeton dans", locked:"Crédité",
    every:"Toutes les", rulesNote:"Chaque site a son propre délai. Le décompte commence dès que tu reçois ton Vote Token.",
  },
} as const;
const marks: Record<Site["key"], string> = {topg:"TG",gtop100:"G¹⁰⁰",gametop:"GT",ggserverlist:"GG",gamestop200:"G²⁰⁰",epictop100:"E",x100top:"X¹⁰⁰",topserver:"TS",privateserverindex:"PSI",xtremetop100:"XT",
  topofmmos:"OM",
  rankedprivate:"RP",
  privateserverws:"PW",
  serveurprive:"SP",
  mmotopforge:"MF",
  privateservernet:"PN",
  supremetop100:"ST",
  mmotop100:"MT",
  rankserveur:"RS",
  gtopservers:"GS",
  topprivateservers:"TP",
  pvperz:"PV",
  rulocus:"RL",
  warperia:"W",
  mutop100:"MU",
  playserverlist:"PL",
  topforge:"TF",
  gametoor:"GR",
  rankmu:"RM",
  mtop:"MP",
  dangertop100:"DT",
  vtop100:"VT",
  bestservers:"BS",
  privategameservers:"PG",
  etopgames:"EG",
  elitetop100x:"EX",
  silkroadtop:"SR",
  topserverssite:"TSS",
  toprealms:"TR",
  topserversgames:"TSG",
  gamingtoplist:"GTL",
  servertop100:"S¹⁰⁰",
  mmtop200:"M²⁰⁰",
};

function interval(key: Site["key"], c: CardProps["c"]) {
  const rule = voteCooldowns[key];
  const duration = rule.hours === 1.5 ? "1 h 30 min" : rule.hours + " h";
  if (rule.local) return "Blackout · " + duration;
  return c.every + " " + duration;
}
type Site = typeof voteDirectory[number];

type CardProps = {
  site: Site;
  c: typeof copy[keyof typeof copy];
  accessToken: string;
  next: string | null;
  seconds: number;
  mode: VoteClickSummary["providers"][number]["verification"];
  ready: boolean;
  loading: boolean;
  scope: string;
  queue: {label: string; note: string};
  pendingArchive: boolean;
  hidden: boolean;
  refresh: () => Promise<void>;
  onReceipt: (data: VoteClickSummary) => void;
  onBlocked: (key: Site["key"], url: string) => void;
};

const VoteCard = memo(function VoteCard({site,c,queue,pendingArchive,accessToken,next,seconds,mode,ready,loading,scope,hidden,refresh,onReceipt,onBlocked}:CardProps) {
  const waiting = !!next;
  const {active,action,start,check} = useVerifiedVote(site,accessToken,mode,"blackout-vote:"+scope+":"+site.key,waiting,onReceipt,refresh,onBlocked);
  const busy = action === "starting" || action === "checking";
  const label = !ready ? loading ? c.checking : c.retry : !mode ? c.support :
    waiting ? pendingArchive ? queue.label : c.locked : mode === "click" ? interval(site.key,c) : c.point + " · " + interval(site.key,c);
  const identity = <>
    <span className={styles.providerMark} aria-hidden="true">{marks[site.key]}</span>
    <span className={styles.provider}>
      <strong>{site.name.split(/(?<=[a-z])(?=[A-Z])|(?<=[.-])/).map((part,i) =>
        <span key={i}>{i > 0 && <wbr/>}{part}</span>)}</strong>
      <small>{label}</small>
    </span>
  </>;
  if (ready && !mode) return <div className={styles.tile} hidden={hidden}>
    <a data-provider={site.key} href={site.url} target="_blank" rel="noopener noreferrer"
      aria-label={c.open + " " + site.name + " · " + c.support}>
      {identity}
      <span className={styles.action}>{c.newTab}<ArrowUpRight size={15} weight="bold" aria-hidden/></span>
    </a>
  </div>;

  return <div className={styles.tile} hidden={hidden}>
    <button type="button" data-provider={site.key} data-cooldown={waiting} disabled={waiting || busy || (!ready && loading)}
      onClick={() => ready ? void start(c,mode === "click" ? pendingArchive ? queue.note : c.saved : "") : void refresh()}
      aria-label={c.open + " " + site.name + " · " + label}
      aria-describedby={waiting ? "vote-countdown-" + site.key : undefined}>
      {identity}
      {waiting ? <span className={styles.countdown} id={"vote-countdown-" + site.key}>
        <small>{pendingArchive ? <Clock size={14} aria-hidden/> : <CheckCircle size={14} weight="fill" aria-hidden/>}{c.wait}</small>
        {seconds ? <time dateTime={"PT"+seconds+"S"}>{formatVoteCountdown(seconds)}</time> : c.checking}
      </span> : <span className={styles.action}>
        {busy || (!ready && loading) ? c.checking : !ready ? c.retry : active ? c.newTab : mode === "click" ? c.point : c.vote}
        {ready && !busy && <ArrowUpRight size={15} weight="bold" aria-hidden/>}
      </span>}
    </button>
    {!waiting && (active || action === "failed" || action === "expired") &&
      <p className={styles.failure} role="status">
        {action === "failed" ? c.failed : action === "expired" ? c.expired : c.unconfirmed}
        {active && <button type="button" disabled={busy} onClick={() => void check()}>{action === "checking" ? c.checking : c.check}</button>}
      </p>}
  </div>;
});

const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
const siteCount: number = voteDirectory.length;
const ruForm = new Intl.PluralRules("ru").select(siteCount);
const ruSiteLabel = ruForm === "one" ? copy.ru.site : ruForm === "few" ? "сайта для голосования" : copy.ru.sites;

export function VotingDirectory({accessToken}:{accessToken:string}) {
  const { refreshSession } = useAuth();
  const {i18n} = useTranslation(), language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language), c = copy[language];
  const [blocked,setBlocked] = useState<{key: Site["key"]; url: string}|null>(null);
  const onBlocked = useCallback((key: Site["key"], url: string) => setBlocked({key,url}),[]);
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
  const queue = queueCopy[language], pendingArchive = summary?.balance === null;
  const statusText = wallet.status === "loading" && !summary ? c.loading :
    wallet.status === "unavailable" ? voteWalletError(language,wallet.error) : "";

  const siteLabel = language === "ru" ? ruSiteLabel : siteCount === 1 ? c.site : c.sites;
  const search = normalize(query.trim());
  const state = new Map(summary?.providers.map(p => [p.key, p]));
  // Current deadlines are authoritative even when older coins cannot be read.
  const rewarded = new Set(summary?.providers.filter(p => p.verification).map(p => p.key));
  const canFilter = rewarded.size > 0;
  const active = canFilter ? filter : 0;
  const cards = voteDirectory.map(site => {
    const provider = state.get(site.key);
    const next = provider?.verification ? provider.nextVoteAt : null;
    const seconds = remaining(next);
    const match = normalize(site.name).includes(search);
    return {site, next, seconds, match, mode:provider?.verification, status: !provider?.verification ? 0 : next ? 2 : 1,
      reviewing: pendingArchive && (!next || provider?.pending !== false)};
  });
  const counts = [0, 0, 0];
  for (const card of cards) if (card.match) {
    counts[0]++;
    if (card.status) counts[card.status]++;
  }
  function reset() {
    setQuery("");
    setFilter(0);
  }

  return <section id="votos" className={styles.directory} aria-labelledby="vote-directory-title">
    <div className={styles.top}>
      <header className={styles.heading}>
        <nav className={styles.breadcrumb} aria-label={c.voting}><Link href="/cuenta">{c.home}</Link><CaretRight size={12}/>{c.voting}</nav>
        <h1 id="vote-directory-title">{c.title} <em>Blackout</em></h1>
        <p className={styles.intro}>{c.intro}</p>
      </header>
      <VoteWallet language={language} summary={summary} remaining={remaining} status={statusText}
        busy={wallet.status === "loading"} failed={wallet.status === "unavailable"} onRefresh={refresh}
        blocked={blocked?.key ?? null} blockedUrl={blocked?.url} onOpen={()=>setBlocked(null)}/>
    </div>

    <VotePodium language={language}/>
    <div className={styles.panel}>
      <h2 className={styles.sr} id="vote-sites-title">{siteCount} {siteLabel}</h2>
      <div className={styles.tools}>
        <div className={styles.filters} role="group" aria-labelledby="vote-sites-title">
          {c.filters.slice(0,canFilter ? 3 : 1).map((name, i) => <button key={i} type="button" aria-pressed={i === active}
            disabled={i > 0 && !canFilter} onClick={() => setFilter(i)}>
            {name} {(i === 0 || canFilter) && <span>{counts[i]}</span>}
          </button>)}
        </div>
        <div className={styles.search}>
          <MagnifyingGlass size={18} aria-hidden/>
          <input type="text" autoComplete="off" maxLength={70} value={query} aria-label={c.search} placeholder={c.search}
            onChange={event => setQuery(event.target.value)} />
          {query && <button type="button" aria-label={c.clear} onClick={reset}><X size={18}/></button>}
        </div>
      </div>
      {counts[active] === 0 && <p role="status" className={styles.empty}>{c.none} <button type="button" onClick={reset}>{c.clear}</button></p>}
      {/* Keep pending requests alive even when a filter hides their buttons. */}
      <div className={styles.grid} id="vote-grid">
        {cards.map(card => <VoteCard key={card.site.key} site={card.site} c={c} queue={queue} pendingArchive={card.reviewing} accessToken={accessToken}
          hidden={!card.match || (active !== 0 && active !== card.status)} next={card.next} seconds={card.seconds}
          ready={!!summary} mode={card.mode} scope={summary?.voteScope ?? ""} loading={wallet.status === "loading"}
          refresh={refresh} onReceipt={wallet.updateSummary} onBlocked={onBlocked}/>)}
      </div>
      <div className={styles.bottom}>
        <Link href="/armeria/clasificaciones?category=votes"><Trophy size={18} weight="duotone"/>{c.rank}<ArrowUpRight size={14}/></Link>
      </div>
    </div>
    {canFilter && <details className={styles.rules}><summary><Clock size={17} aria-hidden/>{c.intervals}<CaretRight size={14} aria-hidden/></summary>
      <p>{c.rulesNote}</p>
      <ul>{voteDirectory.filter(site => rewarded.has(site.key)).map(site => <li key={site.key}>
        <a href={voteCooldowns[site.key].source} target="_blank" rel="noopener noreferrer">{site.name}<ArrowUpRight size={12}/></a>
        <span>{voteCooldowns[site.key].daily && c.daily + " · "}{interval(site.key, c)}</span>
      </li>)}</ul>
    </details>}
  </section>;
}
