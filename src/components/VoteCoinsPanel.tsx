"use client";

import Link from "next/link";
import { ArrowClockwise, ArrowUpRight, Clock, ClockCounterClockwise } from "@phosphor-icons/react";
import { VoteTokenIcon } from "./VoteTokenIcon";
import { TokenMail } from "./TokenMail";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import { useAuth } from "@/context/AuthContext";
import { useVoteCoins } from "@/lib/voting/use-vote-coins";
import { queueCopy, voteWalletCopy, voteWalletError, walletDisplay } from "@/lib/voting/wallet-copy";
import { voteDirectory, type VoteClickSummary } from "@/lib/voting/directory";
import styles from "./VoteCoinsPanel.module.css";
import { LeaderboardLink } from "./armory/LeaderboardLink";

const awardCopy = {
  es: { gift: "Regalo de Blackout", opening: "Saldo inicial asignado" },
  en: { gift: "Gift from Blackout", opening: "Opening balance" },
  pt: { gift: "Presente do Blackout", opening: "Saldo inicial" },
  de: { gift: "Geschenk von Blackout", opening: "Startguthaben" },
  fr: { gift: "Cadeau de Blackout", opening: "Solde initial" },
  it: { gift: "Regalo di Blackout", opening: "Saldo iniziale" },
  ru: { gift: "Подарок от Blackout", opening: "Начальный баланс" },
};

export function VoteCoinsHistory({ summary, language }: { summary: VoteClickSummary | null; language: string }) {
  const c = voteWalletCopy(language);
  const award = summary?.award;
  const rows = summary?.balance === null ? summary.recentHistory : summary?.history;
  const locale = resolveAppLanguage(language);
  const pending = queueCopy[locale].label;
  return <section className={styles.history} aria-label={c.history}>
    <header><ClockCounterClockwise size={21}/><div><h3>{c.history}</h3>{rows && rows.length>=20 && <p>{c.historyNote}</p>}</div></header>
    {award?.giftAt && <div className={styles.award}>
      <strong>{awardCopy[resolveAppLanguage(language)].gift} · +100 Vote Tokens</strong>
      <time dateTime={award.giftAt}>{new Date(award.giftAt).toLocaleString(language, { dateStyle: "medium", timeStyle: "short" })}</time>
    </div>}
    {award && <div className={styles.award}>
      <strong>{awardCopy[resolveAppLanguage(language)][award.kind]} · {award.kind === "gift" ? "+" : ""}{award.points} Vote Tokens</strong>
      <time dateTime={award.at}>{new Date(award.at).toLocaleString(language, { dateStyle: "medium", timeStyle: "short" })}</time>
    </div>}
    {rows?.length ? <ol>{rows.map(row => {
      const site = voteDirectory.find(site => site.key === row.provider)?.name ?? row.provider;
      return <li key={row.id}>
        {"pending" in row && row.pending ? <span className={styles.review}><Clock size={18} aria-hidden/>{pending}</span> :
          <VoteTokenIcon size={24} language={locale} className={styles.plus} receipt={{ site, points: row.points }}>+{row.points}</VoteTokenIcon>}
        <div><strong>{site}</strong>
          <time dateTime={row.at}>{new Date(row.at).toLocaleString(language, { dateStyle: "medium", timeStyle: "short" })}</time></div>
      </li>;
    })}</ol> : !award && <p className={styles.empty}>{summary?.balance != null ? c.empty : c.historyUnavailable}</p>}
  </section>;
}

export function VoteCoinsPanel({ accessToken, username }: { accessToken: string; username?: string }) {
  const { i18n } = useTranslation();
  const { logout, refreshSession } = useAuth();
  const language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language), c = voteWalletCopy(language);
  const { summary, status, error, refresh, updateSummary } = useVoteCoins(accessToken, refreshSession);
  const display = walletDisplay(summary, language);
  return <section id="vote-coins" className={styles.panel} aria-labelledby="account-vote-coins-title">
    <div className={styles.overview}>
      <header className={styles.heading}><VoteTokenIcon size={60} language={language} balance={summary?.balance}/>
        <div><h2 id="account-vote-coins-title">{c.title}</h2><p>{username ? `${c.account} · ${username}` : c.total}</p></div></header>
      {display.amount != null && <div className={styles.balance} aria-live="polite"><strong>{BigInt(display.amount).toLocaleString(language)}</strong>{display.label || c.total}</div>}
      {display.note && <p className={styles.warning} role="status">{display.note}</p>}
      {status === "loading" && <p className={styles.state} role="status">{c.loading}</p>}
      {summary?.alias && <p className={styles.note}>{c.alias} · {summary.alias}</p>}
      <p className={styles.note}>{c.note}</p>
      {status === "unavailable" && <p className={styles.warning} role="status">{voteWalletError(language, error)}</p>}
      <div className={styles.actions}>
        <Link onClick={error === "session_expired" ? logout : undefined} href={error === "session_expired" ? "/login?next=%2Fcuenta%23vote-coins" : "/votar"}>{error === "session_expired" ? c.login : c.vote}<ArrowUpRight size={17}/></Link>
        <button type="button" onClick={() => void refresh()} disabled={status === "loading"}><ArrowClockwise size={16}/>{c.refresh}</button>
      </div>
      {summary?.mailbox && summary.balance !== null &&
        <TokenMail language={language} accessToken={accessToken} ready={status==="ready"}
          balance={summary.balance} mailbox={summary.mailbox} refresh={refresh} updateSummary={updateSummary}/>}
    </div>
    <div><VoteCoinsHistory summary={summary} language={language}/><LeaderboardLink votes/></div>
  </section>;
}
