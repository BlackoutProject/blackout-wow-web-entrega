"use client";

import { useEffect, useRef } from "react";
import { CaretDown } from "@phosphor-icons/react";
import type { AppLanguage } from "@/i18n/settings";
import { voteDirectory, type VoteClickSummary } from "@/lib/voting/directory";
import { voteProgress } from "@/lib/voting/site-progress";
import { formatVoteCountdown, useVoteClock } from "@/lib/voting/use-vote-clock";
import { queueCopy } from "@/lib/voting/wallet-copy";
import styles from "./VoteCoinsPanel.module.css";

const copy = {
  es: {
    available: "Sitios disponibles", sites: "Votos por sitio", ready: "Disponible", credited: "Acreditado",
    next: "Próximo voto en", rate: "1 Vote Token por sitio con recompensa", sent: "Enviados al juego",
    none: "Sin sitios con recompensa activos", checking: "Por verificar",
  },
  en: {
    available: "Available sites", sites: "Votes by site", ready: "Available", credited: "Credited",
    next: "Next vote in", rate: "1 Vote Token per eligible site", sent: "Sent to the game",
    none: "No reward sites are active", checking: "Awaiting update",
  },
  pt: {
    available: "Sites disponíveis", sites: "Votos por site", ready: "Disponível", credited: "Creditado",
    next: "Próximo voto em", rate: "1 Vote Token por site com recompensa", sent: "Enviados ao jogo",
    none: "Nenhum site com recompensa ativo", checking: "Aguardando atualização",
  },
  fr: {
    available: "Sites disponibles", sites: "Votes par site", ready: "Disponible", credited: "Crédité",
    next: "Prochain vote dans", rate: "1 Vote Token par site éligible", sent: "Envoyés en jeu",
    none: "Aucun site avec récompense actif", checking: "En attente de mise à jour",
  },
  de: {
    available: "Verfügbare Seiten", sites: "Stimmen pro Seite", ready: "Verfügbar", credited: "Gutgeschrieben",
    next: "Nächste Stimme in", rate: "1 Vote Token pro berechtigter Seite", sent: "Ins Spiel gesendet",
    none: "Keine Seiten mit Belohnung aktiv", checking: "Aktualisierung ausstehend",
  },
  it: {
    available: "Siti disponibili", sites: "Voti per sito", ready: "Disponibile", credited: "Accreditato",
    next: "Prossimo voto tra", rate: "1 Vote Token per sito idoneo", sent: "Inviati in gioco",
    none: "Nessun sito con ricompensa attivo", checking: "In attesa di aggiornamento",
  },
  ru: {
    available: "Доступные сайты", sites: "Голоса по сайтам", ready: "Доступно", credited: "Начислено",
    next: "До следующего голоса", rate: "1 Vote Token за каждый сайт с наградой", sent: "Отправлено в игру",
    none: "Нет активных сайтов с наградами", checking: "Ожидается обновление",
  },
};

const siteNames = new Map(voteDirectory.map(site => [site.key, site.name] as const));

export function VoteSiteStatus({summary, language, refresh, ready}: {
  summary: VoteClickSummary;
  language: AppLanguage;
  refresh: () => Promise<void>;
  ready: boolean;
}) {
  const c = copy[language];
  const remaining = useVoteClock(summary);
  const { sites, available, pending, credited, expiryKey, next } = voteProgress(summary, remaining);
  const checked = useRef<string | null>(null);

  useEffect(() => {
    if (!expiryKey) { checked.current = null; return; }
    if (ready && checked.current !== expiryKey) {
      checked.current = expiryKey;
      void refresh();
    }
  }, [expiryKey, ready, refresh]);

  const labels = {
    credited: c.credited, pending: queueCopy[language].label,
    checking: c.checking, available: c.ready,
  };
  return <div className={styles.progress}>
    {sites.length ? <>
      <div className={styles.totals}>
        <div><span>{c.available}</span><b>{available} / {sites.length}</b></div>
        {next !== null && <div><span>{c.next}</span>
          <time dateTime={`PT${next}S`}>{formatVoteCountdown(next)}</time></div>}
      </div>
      <p>{c.rate}</p>
      <details>
        <summary><span>{c.sites}</span><CaretDown size={16} aria-hidden/></summary>
        {(credited > 0 || pending > 0) && <p className={styles.breakdown}>
          {credited > 0 && <span>{c.credited} · {credited}</span>}
          {pending > 0 && <span>{labels.pending} · {pending}</span>}
        </p>}
        <ul className={styles.sites} tabIndex={0} aria-label={c.sites}>
          {sites.map(site => <li key={site.key} data-state={site.state}>
            <strong>{siteNames.get(site.key) ?? site.key}</strong>
            <span>{labels[site.state]}
              {site.seconds > 0 && <time dateTime={`PT${site.seconds}S`}>{c.next} {formatVoteCountdown(site.seconds)}</time>}
            </span>
          </li>)}
        </ul>
      </details>
    </> : <p>{c.none}</p>}
    {summary.mailbox && <div className={styles.sent}>
      <span>{c.sent}</span><b>{summary.mailbox.sent.toLocaleString(language)} {summary.mailbox.sent === 1 ? "Vote Token" : "Vote Tokens"}</b>
    </div>}
  </div>;
}
