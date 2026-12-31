"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowClockwise, ArrowRight, ArrowUpRight, CheckCircle, Clock } from "@phosphor-icons/react";
import { VoteTokenIcon } from "./VoteTokenIcon";
import type { AppLanguage } from "@/i18n/settings";
import { voteDirectory, type VoteClickSummary, type VoteDirectoryKey } from "@/lib/voting/directory";
import { formatVoteCountdown } from "@/lib/voting/use-vote-clock";
import { voteWalletCopy, walletDisplay } from "@/lib/voting/wallet-copy";
import styles from "./VoteWallet.module.css";

const labels = {
  es: {
    balance: "Saldo de tu cuenta", credit: "+1 Vote Token de", included: "Ya está incluido en tu saldo.",
    allReady: "Puedes ganar 1 Vote Token en cada sitio.",
    ready: (count: number, total: number) => `Puedes ganar tokens en ${count} de ${total} sitios.`,
    complete: "Ya recibiste un token de cada sitio.", next: "Próximo token en",
    link: "Ver historial", open: "Abrir", blocked: "La pestaña no se abrió.",
  },
  en: {
    balance: "Account balance", credit: "+1 Vote Token from", included: "Already included in your balance.",
    allReady: "You can earn 1 Vote Token on each site.",
    ready: (count: number, total: number) => `You can earn tokens on ${count} of ${total} sites.`,
    complete: "You’ve earned a token on every site.", next: "Next token in",
    link: "View history", open: "Open", blocked: "The tab didn’t open.",
  },
  pt: {
    balance: "Saldo da sua conta", credit: "+1 Vote Token de", included: "Já está incluído no seu saldo.",
    allReady: "Você pode ganhar 1 Vote Token em cada site.",
    ready: (count: number, total: number) => `Você pode ganhar tokens em ${count} de ${total} sites.`,
    complete: "Você já recebeu um token de cada site.", next: "Próximo token em",
    link: "Ver histórico", open: "Abrir", blocked: "A aba não abriu.",
  },
  ru: {
    balance: "Баланс аккаунта", credit: "+1 Vote Token за", included: "Токен уже на балансе.",
    allReady: "На каждом сайте можно получить 1 Vote Token.",
    ready: (count: number, total: number) => `Токены доступны на ${count} из ${total} сайтов.`,
    complete: "Токены получены со всех сайтов.", next: "До токена",
    link: "История", open: "Открыть", blocked: "Вкладка не открылась.",
  },
  it: {
    balance: "Saldo dell’account", credit: "+1 Vote Token da", included: "Già incluso nel saldo.",
    allReady: "Puoi ottenere 1 Vote Token per sito.",
    ready: (count: number, total: number) => `Puoi ottenere token su ${count} siti su ${total}.`,
    complete: "Hai ricevuto un token da ogni sito.", next: "Prossimo token tra",
    link: "Cronologia", open: "Apri", blocked: "La scheda non si è aperta.",
  },
  de: {
    balance: "Kontostand", credit: "+1 Vote Token von", included: "Bereits im Guthaben enthalten.",
    allReady: "Du kannst auf jeder Seite 1 Vote Token erhalten.",
    ready: (count: number, total: number) => `Auf ${count} von ${total} Seiten kannst du Tokens erhalten.`,
    complete: "Du hast auf jeder Seite einen Token erhalten.", next: "Nächster Token in",
    link: "Verlauf anzeigen", open: "Öffnen", blocked: "Der Tab wurde nicht geöffnet.",
  },
  fr: {
    balance: "Solde du compte", credit: "+1 Vote Token sur", included: "Déjà inclus dans ton solde.",
    allReady: "Tu peux gagner 1 Vote Token sur chaque site.",
    ready: (count: number, total: number) => `Sites disponibles : ${count} sur ${total}.`,
    complete: "Tu as gagné un jeton sur chaque site.", next: "Prochain jeton dans",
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
      <VoteTokenIcon language={language} balance={summary?.receivedOnly ? null : summary?.balance} className={styles.inspect}>
        <span className={styles.amount}>
          <span className={styles.label}>{display.label || c.balance}</span>
          <span aria-live="polite" aria-atomic="true">
            {display.amount == null && display.note ? display.note : <>
              <strong>{display.amount != null ? BigInt(display.amount).toLocaleString(language) : "—"}</strong>{" "}
              <span>{display.amount === "1" ? "Vote Token" : "Vote Tokens"}</span>
            </>}
          </span>
        </span>
      </VoteTokenIcon>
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
