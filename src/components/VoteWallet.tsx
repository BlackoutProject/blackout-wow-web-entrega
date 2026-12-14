"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowClockwise, ArrowRight, ArrowUpRight, CheckCircle, Clock, Coins, ShieldCheck } from "@phosphor-icons/react";
import type { AppLanguage } from "@/i18n/settings";
import { voteDirectory, type VoteClickSummary, type VoteDirectoryKey } from "@/lib/voting/directory";
import { formatVoteCountdown } from "@/lib/voting/use-vote-clock";
import { voteWalletCopy } from "@/lib/voting/wallet-copy";
import styles from "./VoteWallet.module.css";

const labels = {
  es: { saved: "Punto guardado", next: "Vuelve en", ready: "Disponibles", waiting: "En espera", link: "Ver historial", open: "Abrir", blocked: "La pestaña no se abrió.", scope: "Saldo de toda tu cuenta", reward: "Cada clic disponible suma 1 Vote Coin a tu cuenta web." },
  en: { saved: "Coin credited", next: "Next vote in", ready: "Available", waiting: "On cooldown", link: "View history", open: "Open", blocked: "The tab didn’t open.", scope: "Account-wide balance", reward: "Each eligible click adds 1 Vote Coin to your web account." },
  pt: { saved: "Ponto registrado", next: "Volte em", ready: "Disponíveis", waiting: "Em espera", link: "Ver histórico", open: "Abrir", blocked: "A aba não abriu.", scope: "Saldo de toda a conta", reward: "Cada clique disponível soma 1 Vote Coin à sua conta web." },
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
  const available = summary?.providers.filter(site => !site.nextVoteAt || !remaining(site.nextVoteAt)).length ?? 0;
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
        <p>{wallet.total}</p>
        <strong aria-live="polite">{summary ? BigInt(summary.balance).toLocaleString(language) : "—"}</strong>
        <span>{summary?.balance === "1" ? "Vote Coin" : "Vote Coins"}</span>
      </div>
      <button type="button" className={styles.refresh} disabled={busy} onClick={onRefresh}
        aria-label={failed ? retry : wallet.refresh} title={failed ? retry : wallet.refresh}>
        <ArrowClockwise size={18} weight="bold"/>
      </button>
    </header>
    <p className={styles.scope}><ShieldCheck size={16} weight="duotone"/>{c.scope}</p>
    {summary && <div className={styles.sites}>
      <div className={styles.counts}><span>{c.ready} <b>{available}</b></span><span>{c.waiting} <b>{summary.providers.length - available}</b></span></div>
      <div className={styles.meter} aria-hidden="true">{summary.providers.map(provider=>
        <i key={provider.key} data-ready={!provider.nextVoteAt}/>)}</div>
    </div>}
    {status ? <div className={styles.status} role="status">{status}
      {failed && <button type="button" onClick={onRefresh} disabled={busy}>{retry}</button>}
    </div> : site && latest && next && remaining(next) > 0 ? <div className={styles.receipt} key={latest.id}>
      <div role="status" className={styles.confirm}>
        <CheckCircle weight="fill" size={24}/><div><strong>{c.saved}</strong><p>{site.name}</p></div>
        <span>+1 <Coins size={17} weight="duotone" aria-label="Vote Coin"/></span>
      </div>
      <div className={styles.timer}><Clock size={16}/>{c.next}<time dateTime={next}>{formatVoteCountdown(remaining(next))}</time></div>
    </div> : <p className={styles.reward}>{c.reward}</p>}
    {retrySite && <div className={styles.popup}>
      <p>{c.blocked}</p>
      <a ref={fallback} href={retrySite.url} target="_blank" rel="noopener noreferrer" onClick={onOpen}>{c.open} {retrySite.name}<ArrowUpRight size={16}/></a>
    </div>}
    {summary?.alias && <p className={styles.alias}>{wallet.alias} <span>{summary.alias}</span></p>}
    <Link className={styles.history} href="/cuenta#vote-coins">{c.link}<ArrowRight size={16} aria-hidden="true"/></Link>
  </section>;
}
