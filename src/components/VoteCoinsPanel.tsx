"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { ArrowClockwise, ArrowDownLeft, ArrowUpRight, Clock, ClockCounterClockwise, EnvelopeSimple } from "@phosphor-icons/react";
import { mailCopy } from "@/lib/voting/token-mail-copy";
import { VoteTokenIcon } from "./VoteTokenIcon";
import { podiumLabel, podiumMonth } from "@/lib/voting/monthly-podium";
import { TokenMail } from "./TokenMail";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage } from "@/i18n/settings";
import { useAuth } from "@/context/AuthContext";
import { useVoteCoins } from "@/lib/voting/use-vote-coins";
import { queueCopy, voteWalletCopy, voteWalletError, walletDisplay } from "@/lib/voting/wallet-copy";
import { voteDirectory, type VoteClickSummary } from "@/lib/voting/directory";
import styles from "./VoteCoinsPanel.module.css";
import { LeaderboardLink } from "./armory/LeaderboardLink";

export function VoteCoinsHistory({ summary, language }: { summary: VoteClickSummary | null; language: string }) {
  const c = voteWalletCopy(language);
  const locale = resolveAppLanguage(language);
  const prize = summary?.prize;
  const history = summary?.balance === null ? summary.recentHistory : summary?.history;
  const rows = prize && history ? [...history, {
    id: "prize-" + prize.month, at: prize.at, points: prize.points,
    provider: podiumLabel[locale][1] + " · " + podiumMonth(locale, prize.month),
  }].sort((a,b) => Date.parse(b.at) - Date.parse(a.at)).slice(0,20) : history;
  const date = new Intl.DateTimeFormat(locale === "pt" ? "pt-BR" : locale, { dateStyle: "medium", timeStyle: "short" });
  const pending = queueCopy[locale].label;
  const deliveries = summary?.mailbox?.recent;
  const title = deliveries ? c.incoming : c.history;
  const votes = <section className={styles.history} aria-label={title}>
    <header>
      {deliveries ? <ArrowDownLeft size={21} weight="bold" className={styles.credit} aria-hidden/> : <ClockCounterClockwise size={21} aria-hidden/>}
      <h3>{title}</h3>
      {rows && rows.length >= 20 && <p>{c.historyNote}</p>}
    </header>
    {rows?.length ? <ol>{rows.map(row => {
      const site = voteDirectory.find(site => site.key === row.provider)?.name ?? row.provider;
      return <li key={row.id}>
        {"pending" in row && row.pending ? <span className={styles.review}><Clock size={18} aria-hidden/>{pending}</span> :
          <VoteTokenIcon size={24} language={locale} className={styles.plus} receipt={{ site, points: row.points }}>+{row.points}</VoteTokenIcon>}
        <div><strong>{site}</strong>
          <time dateTime={row.at}>{date.format(new Date(row.at))}</time></div>
      </li>;
    })}</ol> : summary && <p className={styles.empty}>{summary.balance != null ? c.empty : c.historyUnavailable}</p>}
  </section>;
  if (!deliveries) return votes;

  return <div className={styles.movements}>
    {votes}
    <section className={styles.history} aria-label={c.outgoing}>
      <header>
        <ArrowUpRight size={21} weight="bold" className={styles.debit} aria-hidden/>
        <h3>{c.outgoing}</h3>
        {deliveries.length >= 5 && <p>{c.sentNote}</p>}
      </header>
      {deliveries.length ? <ol>{deliveries.map((row, i) =>
        <li key={row.at + ":" + i}>
          <span className={styles.minus}><EnvelopeSimple size={22} aria-hidden/>−{row.amount.toLocaleString(locale)}</span>
          <div><strong>{row.name}</strong>
            <time dateTime={row.at}>{date.format(new Date(row.at))}</time>
          </div>
        </li>
      )}</ol> : <p className={styles.empty}>{c.noMail}</p>}
    </section>
  </div>;
}

export function VoteCoinsPanel({ accessToken, username, children }: { accessToken: string; username?: string; children: ReactNode }) {
  const { i18n } = useTranslation();
  const { logout, refreshSession } = useAuth();
  const language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language), c = voteWalletCopy(language);
  const { summary, status, error, refresh, updateSummary } = useVoteCoins(accessToken, refreshSession);
  const display = walletDisplay(summary, language);
  const mail = mailCopy[language];
  const reachedAnchor = useRef(false);
  const mailReady = !!summary?.mailbox && summary.balance !== null;
  useEffect(() => {
    if (reachedAnchor.current) return;
    const section = window.location.hash.slice(1);
    if (!["vote-coins","buzon","donor","votos","historial"].includes(section)) return;
    const target = document.getElementById(section);
    if (!target || (!summary && section === "historial")) return;
    reachedAnchor.current = true;
    target.scrollIntoView({block:"start"});
  }, [summary]);
  return <section id="vote-coins" className={styles.panel} aria-labelledby="account-vote-coins-title">
    <div id="votos" className={styles.overview}>
      <header className={styles.heading}><VoteTokenIcon size={60} language={language} balance={summary?.receivedOnly ? null : summary?.balance}/>
        <div><h2 id="account-vote-coins-title">{c.title}</h2>{username && <p>{c.account} · {username}</p>}</div>
        <button type="button" className={styles.refresh} onClick={() => void refresh()} disabled={status === "loading"}
          aria-label={c.refresh} title={c.refresh}><ArrowClockwise size={21} aria-hidden/></button>
      </header>
      {display.amount != null && <div className={styles.balance} aria-live="polite"><strong>{BigInt(display.amount).toLocaleString(language)}</strong>{display.label || c.total}</div>}
      {display.note && <p className={styles.warning} role="status">{display.note}</p>}
      {status === "loading" && !summary && <p className={styles.state} role="status">{c.loading}</p>}
      {status === "unavailable" && <p className={styles.warning} role="status">{voteWalletError(language, error)}</p>}
      <div className={styles.actions}>
        <Link onClick={error === "session_expired" ? logout : undefined} href={error === "session_expired" ? "/login?next=%2Fcuenta%23vote-coins" : "/votar"}>{error === "session_expired" ? c.login : c.vote}<ArrowUpRight size={17}/></Link>
        {mailReady && <a href="#buzon"><EnvelopeSimple size={19} aria-hidden/>{mail.title}</a>}
      </div>
    </div>
    {children}
    {summary?.receivedOnly && <section id="buzon" className={styles.notice} aria-label={mail.title}>
      <h3><EnvelopeSimple size={22} aria-hidden/>{mail.title}</h3>
      <p role="status">{mail.inactive}</p>
    </section>}
    {summary?.mailbox && summary.balance !== null &&
      <TokenMail language={language} accessToken={accessToken} ready={status==="ready"}
        balance={summary.balance} mailbox={summary.mailbox} refresh={refresh} updateSummary={updateSummary}/>}
    <div className={styles.ledger} id="historial">
      <VoteCoinsHistory summary={summary} language={language}/>
      <div className={styles.rank}>
        {summary?.alias && <p>{c.alias} · {summary.alias}</p>}
        <LeaderboardLink votes/>
      </div>
    </div>
  </section>;
}
