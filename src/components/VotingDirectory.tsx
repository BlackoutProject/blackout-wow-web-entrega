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
import { voteWalletError } from "@/lib/voting/wallet-copy";
import { VoteWallet } from "./VoteWallet";
import { useAuth } from "@/context/AuthContext";
import styles from "./VotingDirectory.module.css";

const copy = {
  es: {
    filters: ["Todos", "Disponibles", "En espera"], search: "Buscar sitio", none: "No hay sitios con estos filtros.",
    clear: "Mostrar todos", intervals: "Cuándo puedes ganar otra moneda",
    title:"Vota por", how:"Pulsa «Votar» para ganar 1 Vote Coin. Confirma tu voto en el sitio que se abre.", site:"sitio para votar", sites:"sitios para votar",
    rank:"Top 10 de votos", pending:"Guardando…",
    home:"Mi cuenta", voting:"Votación", newTab:"Votar", open:"Votar en",
    loading:"Consultando tus Vote Coins…", saving:"Guardando tu Vote Coin…",
    opening:"Abriendo", saved:"Tu Vote Coin ya está guardada. Puedes volver a Blackout y elegir otra página.",
    slow:"La página tarda en responder", back:"Volver a Blackout", profile:"Ver ficha del servidor",
    failed:"No pudimos confirmar el punto. Reintenta sin duplicarlo.", retry:"Reintentar", check:"Comprobar y votar",
    point:"+1 Vote Coin", wait:"Próxima moneda en", locked:"Recibida",
    every:"Cada", rulesNote:"Cada sitio tiene su propio plazo. Si no publica uno, Blackout aplica 24 h. Algunos sitios piden el nombre del personaje o un captcha.",
  },
  en: {
    filters: ["All", "Available", "On cooldown"], search: "Search sites", none: "No sites match these filters.",
    clear: "Show all", intervals: "When you can earn another coin",
    title:"Vote for", how:"Select “Vote” to earn 1 Vote Coin. Finish voting on the page that opens.", site:"voting site", sites:"voting sites",
    rank:"Top 10 voters", pending:"Saving…",
    home:"My account", voting:"Voting", newTab:"Vote", open:"Vote on",
    loading:"Loading your Vote Coins…", saving:"Saving your Vote Coin…",
    opening:"Opening", saved:"Your Vote Coin is saved. You can return to Blackout and choose another site.",
    slow:"This site is taking a while to respond", back:"Back to Blackout", profile:"View server listing",
    failed:"We couldn’t confirm the coin. Retry without double counting.", retry:"Retry", check:"Check and vote",
    point:"+1 Vote Coin", wait:"Next coin in", locked:"Credited",
    every:"Every", rulesNote:"Each site has its own cooldown. Blackout uses 24 hours if none is listed. Some sites ask for your character name or a CAPTCHA.",
  },
  pt: {
    filters: ["Todos", "Disponíveis", "Em espera"], search: "Buscar site", none: "Nenhum site corresponde aos filtros.",
    clear: "Mostrar todos", intervals: "Quando você pode ganhar outra moeda",
    title:"Vote no", how:"Clique em “Votar” para ganhar 1 Vote Coin. Conclua o voto na página que abrir.", site:"site para votar", sites:"sites para votar",
    rank:"Top 10 de votos", pending:"Salvando…",
    home:"Minha conta", voting:"Votação", newTab:"Votar", open:"Votar em",
    loading:"Carregando seus Vote Coins…", saving:"Salvando seu Vote Coin…",
    opening:"Abrindo", saved:"Seu Vote Coin já foi registrado. Você pode voltar ao Blackout e escolher outro site.",
    slow:"O site está demorando para responder", back:"Voltar ao Blackout", profile:"Ver página do servidor",
    failed:"Não foi possível confirmar o ponto. Tente de novo sem duplicá-lo.", retry:"Tentar de novo", check:"Verificar e votar",
    point:"+1 Vote Coin", wait:"Próxima moeda em", locked:"Recebida",
    every:"A cada", rulesNote:"Cada site tem seu próprio intervalo. Se não houver um prazo publicado, o Blackout usa 24 h. Alguns sites pedem o nome do personagem ou um captcha.",
  },
  ru: {
    filters: ["Все", "Доступны", "Ожидание"], search: "Найти сайт", none: "Нет подходящих сайтов.",
    clear: "Показать все", intervals: "Когда можно получить ещё монету",
    title:"Голосовать за", how:"Нажми «Голосовать», чтобы получить 1 Vote Coin. Заверши голосование на открывшейся странице.", site:"сайт для голосования", sites:"сайтов для голосования",
    rank:"Топ-10 по голосам", pending:"Сохранение…",
    home:"Мой аккаунт", voting:"Голосование", newTab:"Голосовать", open:"Голосовать на",
    loading:"Загрузка баланса…", saving:"Начисляем Vote Coin…",
    opening:"Открываем", saved:"Монета начислена. Вернись в Blackout, чтобы выбрать другой сайт.",
    slow:"Сайт долго не отвечает", back:"Вернуться в Blackout", profile:"Страница сервера",
    failed:"Начисление не подтверждено. Повторная попытка не добавит лишнюю монету.", retry:"Повторить", check:"Проверить и голосовать",
    point:"+1 Vote Coin", wait:"Следующая монета через", locked:"Начислено",
    every:"Каждые", rulesNote:"У каждого сайта свой интервал. Если он не указан, на Blackout действует пауза в 24 часа. Некоторые сайты запрашивают имя персонажа или CAPTCHA.",
  },
  it: {
    filters: ["Tutti", "Disponibili", "In attesa"], search: "Cerca un sito", none: "Nessun sito corrisponde ai filtri.",
    clear: "Mostra tutti", intervals: "Quando puoi ottenere un’altra moneta",
    title:"Vota per", how:"Premi «Vota» per ottenere 1 Vote Coin. Completa il voto sulla pagina che si apre.", site:"sito di voto", sites:"siti di voto",
    rank:"I 10 utenti più attivi", pending:"Salvataggio…",
    home:"Il mio account", voting:"Votazione", newTab:"Vota", open:"Vota su",
    loading:"Caricamento delle Vote Coins…", saving:"Accredito della Vote Coin…",
    opening:"Apertura", saved:"Vote Coin accreditata. Torna su Blackout e scegli un altro sito.",
    slow:"Il sito tarda a rispondere", back:"Torna a Blackout", profile:"Scheda del server",
    failed:"Accredito non confermato. Puoi riprovare senza duplicare la moneta.", retry:"Riprova", check:"Verifica e vota",
    point:"+1 Vote Coin", wait:"Prossima moneta tra", locked:"Accreditata",
    every:"Ogni", rulesNote:"Ogni sito ha il suo intervallo. Se non è indicato, Blackout applica 24 ore. Alcuni siti richiedono il nome del personaggio o un CAPTCHA.",
  },
  de: {
    filters: ["Alle", "Verfügbar", "Wartezeit"], search: "Seiten suchen", none: "Keine passenden Seiten gefunden.",
    clear: "Alle anzeigen", intervals: "Wann du die nächste Münze erhalten kannst",
    title:"Stimme für", how:"Klicke auf „Abstimmen“, um 1 Vote Coin zu erhalten. Schließe die Abstimmung auf der geöffneten Seite ab.", site:"Abstimmungsseite", sites:"Abstimmungsseiten",
    rank:"Top 10 nach Stimmen", pending:"Speichern…",
    home:"Mein Konto", voting:"Abstimmung", newTab:"Abstimmen", open:"Abstimmen auf",
    loading:"Vote Coins werden geladen…", saving:"Vote Coin wird gutgeschrieben…",
    opening:"Öffne", saved:"Dein Vote Coin wurde gutgeschrieben. Auf Blackout kannst du eine weitere Seite auswählen.",
    slow:"Diese Seite antwortet langsam", back:"Zurück zu Blackout", profile:"Servereintrag ansehen",
    failed:"Gutschrift nicht bestätigt. Beim erneuten Versuch wird nichts doppelt gezählt.", retry:"Wiederholen", check:"Prüfen und abstimmen",
    point:"+1 Vote Coin", wait:"Nächste Münze in", locked:"Gutgeschrieben",
    every:"Alle", rulesNote:"Jede Seite hat eine eigene Wartezeit. Fehlt die Angabe, gelten auf Blackout 24 Stunden. Einige Seiten fragen nach deinem Charakternamen oder zeigen ein CAPTCHA.",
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

const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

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
  function reset() {
    setQuery("");
    setFilter(0);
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

    <div className={styles.panel}>
      <h2 className={styles.sr} id="vote-sites-title">{siteCount} {siteCount === 1 ? c.site : c.sites}</h2>
      <div className={styles.tools}>
        <div className={styles.filters} role="group" aria-labelledby="vote-sites-title">
          {c.filters.map((name, i) => <button key={i} type="button" aria-pressed={i === active}
            disabled={i > 0 && !canFilter} onClick={() => setFilter(i)}>
            {name} <span>{i === 0 || canFilter ? counts[i] : "–"}</span>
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
        {cards.map(card => <VoteCard key={card.site.key} site={card.site} c={c} accessToken={accessToken}
          hidden={!card.match || (active !== 0 && active !== card.status)} next={card.next} seconds={card.seconds}
          confirmed={canFilter && card.seconds === 0} onReceipt={wallet.updateSummary} onBlocked={setBlocked}/>)}
      </div>
      <div className={styles.bottom}>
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
