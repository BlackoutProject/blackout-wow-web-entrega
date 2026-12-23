"use client";

import Link from "next/link";
import { ArrowClockwise, ArrowRight, CheckCircle, Clock, Coins } from "@phosphor-icons/react";
import type { AppLanguage } from "@/i18n/settings";
import { voteDirectory, type VoteClickSummary } from "@/lib/voting/directory";
import { formatVoteCountdown } from "@/lib/voting/use-vote-clock";
import { voteWalletCopy } from "@/lib/voting/wallet-copy";
import styles from "./VoteWallet.module.css";

const labels = {
  es: {
    balance: "Saldo de tu cuenta", credit: "+1 Vote Coin de", included: "Ya está incluida en tu saldo.",
    ready: (count: number, total: number) => `Puedes ganar monedas en ${count} de ${total} sitios.`,
    next: "Próxima moneda en", only: "Único sitio con puntos", pending: "Voto pendiente de confirmación", none: "Ahora mismo ningún sitio da puntos.",
    link: "Ver historial",
  },
  en: {
    balance: "Account balance", credit: "+1 Vote Coin from", included: "Already included in your balance.",
    ready: (count: number, total: number) => `You can earn coins on ${count} of ${total} sites.`,
    next: "Next coin in", only: "Only site with rewards", pending: "Waiting for vote confirmation", none: "No sites award points right now.",
    link: "View history",
  },
  pt: {
    balance: "Saldo da sua conta", credit: "+1 Vote Coin de", included: "Já está incluída no seu saldo.",
    ready: (count: number, total: number) => `Você pode ganhar moedas em ${count} de ${total} sites.`,
    next: "Próxima moeda em", only: "Único site que dá pontos", pending: "Voto aguardando confirmação", none: "Nenhum site dá pontos agora.",
    link: "Ver histórico",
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
};

export function VoteWallet({language,summary,remaining,busy,status,failed,onRefresh}:Props) {
  const c = labels[language], wallet = voteWalletCopy(language);
  const retry = {es:"Reintentar", en:"Try again", pt:"Tentar novamente"}[language];
  const rewards = summary?.providers.filter(site => site.verifiable) ?? [];
  const single = rewards.length === 1 ? voteDirectory.find(site => site.key === rewards[0].key) : undefined;
  const timers = rewards.filter(site => !site.pendingUntil).map(site => site.nextVoteAt ? remaining(site.nextVoteAt) : 0);
  const available = timers.filter(seconds => seconds === 0).length;
  const soonest = timers.length ? Math.min(...timers) : 0;
  const latest = summary?.history[0];
  const site = voteDirectory.find(site => site.name === latest?.provider || site.key === latest?.provider);
  const next = summary?.providers.find(provider => provider.key === site?.key);
  const rewardTime = next?.verifiable ? next.nextVoteAt : null;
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
      {site && latest && rewardTime && remaining(rewardTime) > 0 &&
        <div className={styles.receipt} key={latest.id} role="status">
          <CheckCircle weight="fill" size={20} aria-hidden/>
          <div><strong>{c.credit} {site.name}</strong><p>{c.included}</p></div>
        </div>}
      <div className={styles.sites}>
        {single && <p>{c.only}{" "}<a className={styles.jump} href={`#vote-${single.key}`}>{single.name} <ArrowRight size={16} aria-hidden/></a></p>}
        {!rewards.length ? <p>{c.none}</p> : !timers.length ? <p>{c.pending}</p> :
          soonest > 0 ? <p>{c.next}</p> : !single && <p>{c.ready(available, voteDirectory.length)}</p>}
        {soonest > 0 && <div className={styles.timer}>
          <Clock size={16} aria-hidden/> <time dateTime={`PT${soonest}S`}>{formatVoteCountdown(soonest)}</time>
        </div>}
      </div>
    </>}
    {summary?.alias && <p className={styles.alias}>{wallet.alias} <span>{summary.alias}</span></p>}
    <Link className={styles.history} href="/cuenta#vote-coins">{c.link}<ArrowRight size={16} aria-hidden="true"/></Link>
  </section>;
}
