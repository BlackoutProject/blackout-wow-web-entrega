"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowClockwise, ArrowRight, ArrowUpRight, CheckCircle, Clock, Coins } from "@phosphor-icons/react";
import type { AppLanguage } from "@/i18n/settings";
import { voteDirectory, type VoteClickSummary, type VoteDirectoryKey } from "@/lib/voting/directory";
import { formatVoteCountdown } from "@/lib/voting/use-vote-clock";
import { voteWalletCopy } from "@/lib/voting/wallet-copy";
import styles from "./VoteWallet.module.css";

const labels = {
  es: {
    balance: "Saldo de tu cuenta", credit: "+1 Vote Coin de", included: "Ya está incluida en tu saldo.",
    allReady: "Puedes ganar 1 Vote Coin en cada sitio.",
    ready: (count: number, total: number) => `Puedes ganar monedas en ${count} de ${total} sitios.`,
    complete: "Ya recibiste una moneda de cada sitio.", next: "Próximo sitio disponible en",
    link: "Ver historial", open: "Abrir", blocked: "La pestaña no se abrió.",
  },
  en: {
    balance: "Account balance", credit: "+1 Vote Coin from", included: "Already included in your balance.",
    allReady: "You can earn 1 Vote Coin on each site.",
    ready: (count: number, total: number) => `You can earn coins on ${count} of ${total} sites.`,
    complete: "You’ve earned a coin on every site.", next: "Next site available in",
    link: "View history", open: "Open", blocked: "The tab didn’t open.",
  },
  pt: {
    balance: "Saldo da sua conta", credit: "+1 Vote Coin de", included: "Já está incluída no seu saldo.",
    allReady: "Você pode ganhar 1 Vote Coin em cada site.",
    ready: (count: number, total: number) => `Você pode ganhar moedas em ${count} de ${total} sites.`,
    complete: "Você já recebeu uma moeda de cada site.", next: "Próximo site disponível em",
    link: "Ver histórico", open: "Abrir", blocked: "A aba não abriu.",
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
  blocked: VoteDirectoryKey | null;
  onOpen: () => void;
};

export function VoteWallet({language,summary,remaining,busy,status,failed,onRefresh,blocked,onOpen}:Props) {
  const c = labels[language], wallet = voteWalletCopy(language);
  const retry = {es:"Reintentar", en:"Try again", pt:"Tentar novamente"}[language];
  const timers = summary?.providers.map(site => site.nextVoteAt ? remaining(site.nextVoteAt) : 0) ?? [];
  const available = timers.filter(seconds => seconds === 0).length;
  const soonest = timers.length ? Math.min(...timers) : 0;
  const latest = summary?.history[0];
  const site = voteDirectory.find(site => site.name === latest?.provider || site.key === latest?.provider);
  const next = summary?.providers.find(provider => provider.key === site?.key)?.nextVoteAt;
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
        <p>{c.balance}</p>
        <div aria-live="polite" aria-atomic="true">
          <strong>{summary ? BigInt(summary.balance).toLocaleString(language) : "—"}</strong>{" "}
          <span>{summary?.balance === "1" ? "Vote Coin" : "Vote Coins"}</span>
        </div>
      </div>
      <button type="button" className={styles.refresh} disabled={busy} onClick={onRefresh}
        aria-label={failed ? retry : wallet.refresh} title={failed ? retry : wallet.refresh}>
        <ArrowClockwise size={18} weight="bold" aria-hidden/>
      </button>
    </header>
    {status ? <div className={styles.status} role="status">{status}
      {failed && <button type="button" onClick={onRefresh} disabled={busy}>{retry}</button>}
    </div> : summary && <>
      {site && latest && next && remaining(next) > 0 &&
        <div className={styles.receipt} key={latest.id} role="status">
          <CheckCircle weight="fill" size={20} aria-hidden/>
          <div><strong>{c.credit} {site.name}</strong><p>{c.included}</p></div>
        </div>}
      <div className={styles.sites}>
        <p>{available === timers.length ? c.allReady : available ? c.ready(available, timers.length) : c.complete}</p>
        {soonest > 0 && <div className={styles.timer}>
          <Clock size={16} aria-hidden/>{c.next} <time dateTime={`PT${soonest}S`}>{formatVoteCountdown(soonest)}</time>
        </div>}
      </div>
    </>}
    {retrySite && <div className={styles.popup}>
      <p>{c.blocked}</p>
      <a ref={fallback} href={retrySite.url} target="_blank" rel="noopener noreferrer" onClick={onOpen}>{c.open} {retrySite.name}<ArrowUpRight size={16}/></a>
    </div>}
    {summary?.alias && <p className={styles.alias}>{wallet.alias} <span>{summary.alias}</span></p>}
    <Link className={styles.history} href="/cuenta#vote-coins">{c.link}<ArrowRight size={16} aria-hidden="true"/></Link>
  </section>;
}
