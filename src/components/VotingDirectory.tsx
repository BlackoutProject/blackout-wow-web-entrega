"use client";

import { memo, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CaretRight, CheckCircle, Clock, MagnifyingGlass, Trophy, X } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import { newVoteRequestId, voteDirectory, type VoteClickSummary } from "@/lib/voting/directory";
import { reserveVoteTab } from "@/lib/voting/vote-tab";
import { voteCooldowns } from "@/lib/voting/cooldowns";
import { recordVoteClick, useVoteCoins, VoteCoinsRequestError } from "@/lib/voting/use-vote-coins";
import { formatVoteCountdown, useVoteClock } from "@/lib/voting/use-vote-clock";
import { queueCopy, voteWalletError } from "@/lib/voting/wallet-copy";
import { VoteWallet } from "./VoteWallet";
import { useAuth } from "@/context/AuthContext";
import styles from "./VotingDirectory.module.css";

const copy = {
  es: {
    unconfirmed: "Puedes votar en el sitio. La moneda sigue sin confirmar. Vuelve a intentarlo aquí más tarde.",
    filters: ["Todos", "Disponibles", "En espera"], search: "Buscar sitio", none: "No hay sitios con estos filtros.",
    clear: "Mostrar todos", intervals: "Cuándo puedes ganar otra moneda",
    title:"Vota por", how:"Abre un sitio disponible para ganar 1 Vote Coin y completa el voto allí. El reloj indica cuándo puedes volver a votar en Blackout.", site:"sitio para votar", sites:"sitios para votar",
    rank:"Top 10 de votos", pending:"Guardando…",
    home:"Mi cuenta", voting:"Votación", newTab:"Abrir", checking:"Comprobando…", daily:"Un voto al día", typical:"Cada 12 h aprox.", open:"Votar en",
    loading:"Consultando tus Vote Coins…", saving:"Guardando tu Vote Coin…",
    opening:"Abriendo", saved:"Tu Vote Coin ya está guardada. Puedes volver a Blackout y elegir otra página.",
    slow:"La página tarda en responder", back:"Volver a Blackout", profile:"Ver ficha del servidor",
    failed:"No pudimos confirmar el punto. Reintenta sin duplicarlo.", retry:"Reintentar", check:"Comprobar",
    point:"+1 Vote Coin", wait:"Próxima moneda en", locked:"Recibida",
    every:"Cada", rulesNote:"El sitio puede contar desde que terminas de votar o aplicar un límite por conexión. Si marca otra hora, sigue su reloj. «Blackout» indica un plazo propio para la moneda.",
  },
  en: {
    unconfirmed: "You can vote on the site. Your coin hasn’t been confirmed. Try again here later.",
    filters: ["All", "Available", "On cooldown"], search: "Search sites", none: "No sites match these filters.",
    clear: "Show all", intervals: "When you can earn another coin",
    title:"Vote for", how:"Open an eligible site to earn 1 Vote Coin, then vote there. The timer shows when you can earn another coin on Blackout.", site:"voting site", sites:"voting sites",
    rank:"Top 10 voters", pending:"Saving…",
    home:"My account", voting:"Voting", newTab:"Open", checking:"Checking…", daily:"One vote a day", typical:"About 12 h", open:"Vote on",
    loading:"Loading your Vote Coins…", saving:"Saving your Vote Coin…",
    opening:"Opening", saved:"Your Vote Coin is saved. You can return to Blackout and choose another site.",
    slow:"This site is taking a while to respond", back:"Back to Blackout", profile:"View server listing",
    failed:"We couldn’t confirm the coin. Retry without double counting.", retry:"Retry", check:"Check",
    point:"+1 Vote Coin", wait:"Next coin in", locked:"Credited",
    every:"Every", rulesNote:"A site may count from when you finish voting or limit votes per connection. Follow its timer if it differs. “Blackout” marks a coin interval set by us.",
  },
  pt: {
    unconfirmed: "Você pode votar no site. A moeda ainda não foi confirmada. Tente novamente aqui mais tarde.",
    filters: ["Todos", "Disponíveis", "Em espera"], search: "Buscar site", none: "Nenhum site corresponde aos filtros.",
    clear: "Mostrar todos", intervals: "Quando você pode ganhar outra moeda",
    title:"Vote no", how:"Abra um site com moeda para ganhar 1 Vote Coin e conclua o voto lá. O relógio indica quando você pode ganhar outra moeda no Blackout.", site:"site para votar", sites:"sites para votar",
    rank:"Top 10 de votos", pending:"Salvando…",
    home:"Minha conta", voting:"Votação", newTab:"Abrir", checking:"Verificando…", daily:"Um voto por dia", typical:"Cerca de 12 h", open:"Votar em",
    loading:"Carregando seus Vote Coins…", saving:"Salvando seu Vote Coin…",
    opening:"Abrindo", saved:"Seu Vote Coin já foi registrado. Você pode voltar ao Blackout e escolher outro site.",
    slow:"O site está demorando para responder", back:"Voltar ao Blackout", profile:"Ver página do servidor",
    failed:"Não foi possível confirmar o ponto. Tente de novo sem duplicá-lo.", retry:"Tentar de novo", check:"Verificar",
    point:"+1 Vote Coin", wait:"Próxima moeda em", locked:"Recebida",
    every:"A cada", rulesNote:"O site pode contar a partir da confirmação do voto ou limitar votos por conexão. Se o prazo for diferente, siga o relógio do site. «Blackout» indica um intervalo definido por nós para a moeda.",
  },
  ru: {
    unconfirmed: "На сайте можно проголосовать. Начисление монеты пока не подтверждено. Повторите попытку здесь позже.",
    filters: ["Все", "Доступно", "Ожидание"], search: "Найти сайт", none: "Нет подходящих сайтов.",
    clear: "Показать все", intervals: "Когда можно получить ещё монету",
    title:"Голосовать за", how:"Открой сайт с монетой, чтобы получить 1 Vote Coin, и проголосуй там. Таймер показывает, когда можно снова получить монету на Blackout.", site:"сайт для голосования", sites:"сайтов для голосования",
    rank:"Топ-10 по голосам", pending:"Сохранение…",
    home:"Мой аккаунт", voting:"Голосование", newTab:"Открыть", checking:"Проверяем…", daily:"Один голос в день", typical:"Около 12 ч", open:"Голосовать на",
    loading:"Загрузка баланса…", saving:"Начисляем Vote Coin…",
    opening:"Открываем", saved:"Монета начислена. Вернись в Blackout, чтобы выбрать другой сайт.",
    slow:"Сайт долго не отвечает", back:"Вернуться в Blackout", profile:"Страница сервера",
    failed:"Начисление не подтверждено. Повторная попытка не добавит лишнюю монету.", retry:"Повторить", check:"Проверить",
    point:"+1 Vote Coin", wait:"Следующая монета через", locked:"Начислено",
    every:"Каждые", rulesNote:"Сайт может вести отсчёт с момента голосования или учитывать все голоса с одного IP. Если таймеры отличаются, ориентируйся на таймер сайта. «Blackout» означает, что интервал для монеты задали мы.",
  },
  it: {
    unconfirmed: "Puoi votare sul sito. L’accredito della moneta non è ancora confermato. Riprova qui più tardi.",
    filters: ["Tutti", "Disponibili", "In attesa"], search: "Cerca un sito", none: "Nessun sito corrisponde ai filtri.",
    clear: "Mostra tutti", intervals: "Quando puoi ottenere un’altra moneta",
    title:"Vota per", how:"Apri un sito con una moneta disponibile per ottenere 1 Vote Coin e vota lì. Il timer indica quando puoi ottenere un’altra moneta su Blackout.", site:"sito di voto", sites:"siti di voto",
    rank:"I 10 utenti più attivi", pending:"Salvataggio…",
    home:"Il mio account", voting:"Votazione", newTab:"Apri", checking:"Verifica…", daily:"Un voto al giorno", typical:"Circa 12 h", open:"Vota su",
    loading:"Caricamento delle Vote Coins…", saving:"Accredito della Vote Coin…",
    opening:"Apertura", saved:"Vote Coin accreditata. Torna su Blackout e scegli un altro sito.",
    slow:"Il sito tarda a rispondere", back:"Torna a Blackout", profile:"Scheda del server",
    failed:"Accredito non confermato. Puoi riprovare senza duplicare la moneta.", retry:"Riprova", check:"Verifica",
    point:"+1 Vote Coin", wait:"Prossima moneta tra", locked:"Accreditata",
    every:"Ogni", rulesNote:"Il sito può contare dalla conferma del voto o limitare i voti per connessione. Se i tempi sono diversi, segui il timer del sito. «Blackout» indica un intervallo deciso da noi per la moneta.",
  },
  de: {
    unconfirmed: "Du kannst auf der Seite abstimmen. Die Gutschrift ist noch nicht bestätigt. Versuche es hier später erneut.",
    filters: ["Alle", "Verfügbar", "Wartezeit"], search: "Seiten suchen", none: "Keine passenden Seiten gefunden.",
    clear: "Alle anzeigen", intervals: "Wann du die nächste Münze erhalten kannst",
    title:"Stimme für", how:"Öffne eine Seite mit verfügbarer Münze, um 1 Vote Coin zu erhalten. Stimme dort ab. Der Timer zeigt, wann du auf Blackout die nächste Münze erhalten kannst.", site:"Abstimmungsseite", sites:"Abstimmungsseiten",
    rank:"Top 10 nach Stimmen", pending:"Speichern…",
    home:"Mein Konto", voting:"Abstimmung", newTab:"Öffnen", checking:"Prüfung…", daily:"Eine Stimme pro Tag", typical:"Etwa 12 Std.", open:"Abstimmen auf",
    loading:"Vote Coins werden geladen…", saving:"Vote Coin wird gutgeschrieben…",
    opening:"Öffne", saved:"Dein Vote Coin wurde gutgeschrieben. Auf Blackout kannst du eine weitere Seite auswählen.",
    slow:"Diese Seite antwortet langsam", back:"Zurück zu Blackout", profile:"Servereintrag ansehen",
    failed:"Gutschrift nicht bestätigt. Beim erneuten Versuch wird nichts doppelt gezählt.", retry:"Wiederholen", check:"Prüfen",
    point:"+1 Vote Coin", wait:"Nächste Münze in", locked:"Gutgeschrieben",
    every:"Alle", rulesNote:"Die Seite kann ab der Stimmabgabe zählen oder Stimmen pro Anschluss begrenzen. Bei Abweichungen gilt ihr Timer. „Blackout“ kennzeichnet eine von uns festgelegte Wartezeit für die Münze.",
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
  playserverlist:"PL",
  topforge:"TF",
  gametoor:"GR",
  rankmu:"RM",
  mtop:"MP",
  gameservertop:"GST",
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
  if (rule.typical) return c.typical;
  return c.every + " " + duration;
}
type Site = typeof voteDirectory[number];

type CardProps = {
  site: Site;
  c: typeof copy[keyof typeof copy];
  accessToken: string;
  next: string | null;
  seconds: number;
  confirmed: boolean;
  queue: {label: string; note: string};
  pendingArchive: boolean;
  hidden: boolean;
  onReceipt: (data: VoteClickSummary) => void;
  onBlocked: (key: Site["key"]) => void;
};

// RequireAccount already verified the session. A balance request is informational.
// Each POST independently checks the session and this specific directory's timer.
const VoteCard = memo(function VoteCard({site,c,queue,pendingArchive,accessToken,next,seconds,confirmed,hidden,onReceipt,onBlocked}:CardProps) {
  const { refreshSession } = useAuth();
  const [action, setAction] = useState<"idle"|"saving"|"failed"|"session"|"unconfirmed">("idle");
  const pending = useRef<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const tab = useRef<ReturnType<typeof reserveVoteTab>>(null);
  // Only a new server snapshot can release a previously locked site.
  const checking = !!next && seconds === 0;
  const waiting = !!next;
  const saving = action === "saving";
  const failed = !waiting && (action === "failed" || action === "session" || action === "unconfirmed");
  const label = checking ? c.checking : waiting ? (pendingArchive ? queue.label : c.locked) : saving ? c.saving : failed ? c.retry : pendingArchive ? c.newTab : confirmed ? c.point : c.check;

  useEffect(() => () => {
    request.current?.abort();
    tab.current?.close();
  }, []);
  useEffect(() => {
    // Another tab (or a refresh after a lost response) confirmed the credit.
    if (waiting) {
      pending.current = null;
      if (action !== "saving" && action !== "idle") setAction("idle");
    }
  }, [waiting, action]);

  function openSite(message: string, credited: boolean) {
    try {
      if (!tab.current?.open(message, credited)) onBlocked(site.key);
    } catch {
      tab.current?.close();
      onBlocked(site.key);
    }
  }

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
      const queued = data.balance === null && data.providers.find(row => row.key === site.key)?.pending !== false;
      openSite(queued ? queue.note : c.saved, !queued);
    } catch (error) {
      if (!controller.signal.aborted && error instanceof VoteCoinsRequestError && error.message === "credit_unavailable") {
        // Keep the original request ID for a safe retry if the write response was lost.
        setAction("unconfirmed");
        openSite(c.unconfirmed, false);
        return;
      }
      tab.current?.close();
      if (controller.signal.aborted) return;
      // A slow read or another device may have shown an outdated balance.
      // Keep the real deadline, without navigating or claiming a new coin.
      if (error instanceof VoteCoinsRequestError && error.message === "cooldown" && error.summary) {
        pending.current = null;
        onReceipt(error.summary);
        setAction("idle");
        return;
      }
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
        <strong>{site.name.split(/(?<=[a-z])(?=[A-Z])|(?<=\.)/).map((part, i) =>
          <span key={i}>{i > 0 && <wbr/>}{part}</span>)}</strong>
        <small>{interval(site.key, c)}</small>
      </span>
      {checking ? <span id={`vote-countdown-${site.key}`} className={styles.countdown} role="status">{c.checking}</span>
      : waiting ? <span className={styles.countdown} id={`vote-countdown-${site.key}`}>
        <small>{pendingArchive ? <><Clock size={14} aria-hidden/>{queue.label}</> : <><CheckCircle size={14} weight="fill" aria-hidden/>{c.locked}</>}</small>
        <span className={styles.sr}>{c.wait}</span>
        <time dateTime={`PT${seconds}S`}>{formatVoteCountdown(seconds)}</time>
      </span> : <span className={styles.action} aria-live="polite">
        {saving ? c.pending : failed ? c.retry : confirmed ? c.newTab : c.check}{!saving && <ArrowUpRight size={15} weight="bold" aria-hidden/>}
      </span>}
    </button>
    {failed && <p className={styles.failure} role="status" id={`vote-error-${site.key}`}>
      {action === "unconfirmed" ? c.unconfirmed : c.failed}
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
  const queue = queueCopy[language], pendingArchive = summary?.balance === null;
  const statusText = wallet.status === "loading" && !summary ? c.loading :
    wallet.status === "unavailable" ? voteWalletError(language,wallet.error) : "";

  const siteLabel = language === "ru" ? ruSiteLabel : siteCount === 1 ? c.site : c.sites;
  const search = normalize(query.trim());
  const state = new Map(summary?.providers.map(p => [p.key, p]));
  // Current deadlines are authoritative even when older coins cannot be read.
  const canFilter = !!summary;
  const active = canFilter ? filter : 0;
  const cards = voteDirectory.map(site => {
    const provider = state.get(site.key);
    const next = provider?.nextVoteAt ?? null;
    const seconds = remaining(next);
    const match = normalize(site.name).includes(search);
    // If a verification fails, allow a server-checked retry, never promise a reward.
    const deadline = seconds === 0 && wallet.status === "unavailable" ? null : next;
    return {site, next:deadline, seconds, match, status: deadline ? 2 : 1,
      reviewing: pendingArchive && (!deadline || provider?.pending !== false)};
  });
  const counts = [0, 0, 0];
  for (const card of cards) if (card.match) {
    counts[0]++;
    counts[card.status]++;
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
        {!pendingArchive && <p>{c.how}</p>}
      </header>
      <VoteWallet language={language} summary={summary} remaining={remaining} status={statusText}
        busy={wallet.status === "loading"} failed={wallet.status === "unavailable"} onRefresh={refresh}
        blocked={blocked} onOpen={()=>setBlocked(null)}/>
    </div>

    <div className={styles.panel}>
      <h2 className={styles.sr} id="vote-sites-title">{siteCount} {siteLabel}</h2>
      <div className={styles.tools}>
        <div className={styles.filters} role="group" aria-labelledby="vote-sites-title">
          {c.filters.map((name, i) => <button key={i} type="button" aria-pressed={i === active}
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
          confirmed={wallet.status === "ready" && !card.next} onReceipt={wallet.updateSummary} onBlocked={setBlocked}/>)}
      </div>
      <div className={styles.bottom}>
        <Link href="/armeria/clasificaciones?category=votes"><Trophy size={18} weight="duotone"/>{c.rank}<ArrowUpRight size={14}/></Link>
      </div>
    </div>
    <details className={styles.rules}><summary><Clock size={17} aria-hidden/>{c.intervals}<CaretRight size={14} aria-hidden/></summary>
      <p>{c.rulesNote}</p>
      <ul>{voteDirectory.map(site => <li key={site.key}>
        <a href={voteCooldowns[site.key].source} target="_blank" rel="noopener noreferrer">{site.name}<ArrowUpRight size={12}/></a>
        <span>{voteCooldowns[site.key].daily && c.daily + " · "}{interval(site.key, c)}</span>
      </li>)}</ul>
    </details>
  </section>;
}
