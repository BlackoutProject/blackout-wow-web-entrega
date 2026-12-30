"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowClockwise, ArrowRight, ArrowUpRight, CheckCircle, Clock, Coins } from "@phosphor-icons/react";
import type { AppLanguage } from "@/i18n/settings";
import { voteDirectory, type VoteClickSummary, type VoteDirectoryKey } from "@/lib/voting/directory";
import { formatVoteCountdown } from "@/lib/voting/use-vote-clock";
import { voteWalletCopy, walletDisplay } from "@/lib/voting/wallet-copy";
import styles from "./VoteWallet.module.css";

const labels = {
  es: {
    balance: "Saldo de tu cuenta", credit: "+1 Vote Coin de", included: "Ya está incluida en tu saldo.",
    allReady: "Puedes ganar 1 Vote Coin en cada sitio.",
    ready: (count: number, total: number) => `Puedes ganar monedas en ${count} de ${total} sitios.`,
    complete: "Ya recibiste una moneda de cada sitio.", next: "Próxima moneda en",
    link: "Ver historial", open: "Abrir", blocked: "La pestaña no se abrió.",
  },
  en: {
    balance: "Account balance", credit: "+1 Vote Coin from", included: "Already included in your balance.",
    allReady: "You can earn 1 Vote Coin on each site.",
    ready: (count: number, total: number) => `You can earn coins on ${count} of ${total} sites.`,
    complete: "You’ve earned a coin on every site.", next: "Next coin in",
    link: "View history", open: "Open", blocked: "The tab didn’t open.",
  },
  pt: {
    balance: "Saldo da sua conta", credit: "+1 Vote Coin de", included: "Já está incluída no seu saldo.",
    allReady: "Você pode ganhar 1 Vote Coin em cada site.",
    ready: (count: number, total: number) => `Você pode ganhar moedas em ${count} de ${total} sites.`,
    complete: "Você já recebeu uma moeda de cada site.", next: "Próxima moeda em",
    link: "Ver histórico", open: "Abrir", blocked: "A aba não abriu.",
  },
  ru: {
    balance: "Баланс аккаунта", credit: "+1 Vote Coin за", included: "Монета уже на балансе.",
    allReady: "На каждом сайте можно получить 1 Vote Coin.",
    ready: (count: number, total: number) => `Монеты доступны на ${count} из ${total} сайтов.`,
    complete: "Монеты получены со всех сайтов.", next: "До монеты",
    link: "История", open: "Открыть", blocked: "Вкладка не открылась.",
  },
  it: {
    balance: "Saldo dell’account", credit: "+1 Vote Coin da", included: "Già inclusa nel saldo.",
    allReady: "Puoi ottenere 1 Vote Coin per sito.",
    ready: (count: number, total: number) => `Puoi ottenere monete su ${count} siti su ${total}.`,
    complete: "Hai ricevuto una moneta da ogni sito.", next: "Prossima moneta tra",
    link: "Cronologia", open: "Apri", blocked: "La scheda non si è aperta.",
  },
  de: {
    balance: "Kontostand", credit: "+1 Vote Coin von", included: "Bereits im Guthaben enthalten.",
    allReady: "Du kannst auf jeder Seite 1 Vote Coin erhalten.",
    ready: (count: number, total: number) => `Auf ${count} von ${total} Seiten kannst du Münzen erhalten.`,
    complete: "Du hast auf jeder Seite eine Münze erhalten.", next: "Nächste Münze in",
    link: "Verlauf anzeigen", open: "Öffnen", blocked: "Der Tab wurde nicht geöffnet.",
  },
  fr: {
    balance: "Solde du compte", credit: "+1 Vote Coin sur", included: "Déjà inclus dans ton solde.",
    allReady: "Tu peux gagner 1 Vote Coin sur chaque site.",
    ready: (count: number, total: number) => `Sites disponibles : ${count} sur ${total}.`,
    complete: "Tu as gagné une pièce sur chaque site.", next: "Prochaine pièce dans",
    link: "Voir l’historique", open: "Ouvrir", blocked: "L’onglet ne s’est pas ouvert.",
  },
};

type Props = {
  language: AppLanguage;
  summary: VoteClickSummary | null;
  remaining: (next: string | null) => number;
  busy: boolean;
  status: string;
  failed: boolean;
  onRefresh: () => void;
  blockedUrl?: string;
  blocked: VoteDirectoryKey | null;
  onOpen: () => void;
};

export function VoteWallet({language,summary,remaining,busy,status,failed,onRefresh,blocked,blockedUrl,onOpen}:Props) {
  const c = labels[language], wallet = voteWalletCopy(language);
  const display = walletDisplay(summary, language);
  const retry = {es:"Reintentar", en:"Try again", pt:"Tentar novamente", ru: "Повторить", it: "Riprova", de: "Erneut versuchen", fr: "Réessayer"}[language];
  const providers = summary?.providers.filter(p => p.verification) ?? [];
  const timers = providers.map(site => site.nextVoteAt ? remaining(site.nextVoteAt) : 0) ?? [];
  const available = providers.filter(site => !site.nextVoteAt).length ?? 0;
  const soonest = timers.length ? Math.min(...timers) : 0;
  const latest = summary?.balance === null ? summary.recentHistory?.[0] : summary?.history[0];
  const site = voteDirectory.find(site => site.name === latest?.provider || site.key === latest?.provider);
  const next = providers.find(provider => provider.key === site?.key)?.nextVoteAt;
  const retrySite = voteDirectory.find(site => site.key === blocked);
  const fallback = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    // On small screens the wallet can be far above the clicked directory.
    if (blocked) fallback.current?.focus();
  }, [blocked]);
  return <section className={styles.wallet} aria-label={wallet.title}>
    <header className={styles.total}>
      <div className={styles.coin} aria-hidden="true"><Coins size={36} weight="duotone"/></div>
      <div className={styles.amount}>
        <p>{display.label || c.balance}</p>
        <div aria-live="polite" aria-atomic="true">
          {display.amount == null && display.note ? display.note : <>
            <strong>{display.amount != null ? BigInt(display.amount).toLocaleString(language) : "—"}</strong>{" "}
            <span>{display.amount === "1" ? "Vote Coin" : "Vote Coins"}</span>
          </>}
        </div>
      </div>
      <Link className={styles.history} href="/cuenta#vote-coins">{c.link}<ArrowRight size={16} aria-hidden="true"/></Link>
      <button type="button" className={styles.refresh} disabled={busy} onClick={onRefresh}
        aria-label={failed ? retry : wallet.refresh} title={failed ? retry : wallet.refresh}>
        <ArrowClockwise size={18} weight="bold" aria-hidden/>
      </button>
    </header>
    {status ? <div className={styles.status} role="status">{status}
      {failed && <button type="button" onClick={onRefresh} disabled={busy}>{retry}</button>}
    </div> : summary && <>
      {display.amount != null && display.note && <div className={styles.status} role="status">{display.note}</div>}
      {site && latest && !("pending" in latest && latest.pending) && next && remaining(next) > 0 &&
        <div className={styles.receipt} key={latest.id} role="status">
          <CheckCircle weight="fill" size={20} aria-hidden/>
          <div><strong>{c.credit} {site.name}</strong><p className={styles.hidden}>{c.included}</p></div>
        </div>}
      <div className={soonest ? styles.sites : styles.hidden}>
        {summary.balance !== null && timers.length === voteDirectory.length && <p>{available === timers.length ? c.allReady : available ? c.ready(available, timers.length) : c.complete}</p>}
        {soonest > 0 && <div className={styles.timer}>
          <Clock size={16} aria-hidden/>{c.next} <time dateTime={`PT${soonest}S`}>{formatVoteCountdown(soonest)}</time>
        </div>}
      </div>
    </>}
    {retrySite && <div className={styles.popup}>
      <p>{c.blocked}</p>
      <a ref={fallback} href={blockedUrl || retrySite.url} target="_blank" rel="noopener noreferrer" onClick={onOpen}>{c.open} {retrySite.name}<ArrowUpRight size={16}/></a>
    </div>}
  </section>;
}
