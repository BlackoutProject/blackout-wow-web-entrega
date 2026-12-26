"use client";

import Link from "next/link";
import { ArrowClockwise, ArrowUpRight, Coins, ClockCounterClockwise } from "@phosphor-icons/react";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import { useAuth } from "@/context/AuthContext";
import { useVoteCoins } from "@/lib/voting/use-vote-coins";
import { queueCopy, voteWalletCopy, voteWalletError } from "@/lib/voting/wallet-copy";
import { voteDirectory, type VoteClickSummary } from "@/lib/voting/directory";
import styles from "./VoteCoinsPanel.module.css";
import { LeaderboardLink } from "./armory/LeaderboardLink";

export function VoteCoinsHistory({ summary, language }: { summary: VoteClickSummary | null; language: string }) {
  const c = voteWalletCopy(language);
  return <section className={styles.history} aria-label={c.history}>
    <header><ClockCounterClockwise size={21}/><div><h3>{c.history}</h3>{summary && summary.history.length>=20 && <p>{c.historyNote}</p>}</div></header>
    {summary ? summary.history.length ? <ol>{summary.history.map(row => <li key={row.id}>
      <span className={styles.plus}>+{row.points}</span><div><strong>{voteDirectory.find(site => site.key === row.provider)?.name ?? row.provider}</strong>
        <time dateTime={row.at}>{new Date(row.at).toLocaleString(language, { dateStyle: "medium", timeStyle: "short" })}</time></div>
    </li>)}</ol> : <p className={styles.empty}>{c.empty}</p> : <p className={styles.empty}>{c.historyUnavailable}</p>}
  </section>;
}

export function VoteCoinsPanel({ accessToken, username }: { accessToken: string; username?: string }) {
  const { i18n } = useTranslation();
  const { logout, refreshSession } = useAuth();
  const language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language), c = voteWalletCopy(language);
  const { summary, status, error, refresh } = useVoteCoins(accessToken, refreshSession);
  return <section id="vote-coins" className={styles.panel} aria-labelledby="account-vote-coins-title">
    <div className={styles.overview}>
      <header className={styles.heading}><span className={styles.coin} aria-hidden="true"><Coins size={32} weight="duotone"/></span>
        <div><h2 id="account-vote-coins-title">{c.title}</h2><p>{username ? `${c.account} · ${username}` : c.total}</p></div></header>
      <div className={styles.balance} aria-live="polite"><strong>{summary?.balance != null ? BigInt(summary.balance).toLocaleString(language) : "—"}</strong></div>
      {summary?.balance === null && <p className={styles.warning} role="status">{queueCopy[language].label} · {summary.pendingCount}. {queueCopy[language].note}</p>}
      {status === "loading" && <p className={styles.state} role="status">{c.loading}</p>}
      {summary?.alias && <p className={styles.note}>{c.alias} · {summary.alias}</p>}
      <p className={styles.note}>{c.note}</p>
      {status === "unavailable" && <p className={styles.warning} role="status">{voteWalletError(language, error)}</p>}
      <div className={styles.actions}>
        <Link onClick={error === "session_expired" ? logout : undefined} href={error === "session_expired" ? "/login?next=%2Fcuenta%23vote-coins" : "/votar"}>{error === "session_expired" ? c.login : c.vote}<ArrowUpRight size={17}/></Link>
        <button type="button" onClick={() => void refresh()} disabled={status === "loading"}><ArrowClockwise size={16}/>{c.refresh}</button>
      </div>
    </div>
    <div><VoteCoinsHistory summary={summary?.balance === null ? null : summary} language={language}/><LeaderboardLink votes/></div>
  </section>;
}
