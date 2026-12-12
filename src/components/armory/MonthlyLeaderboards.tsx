"use client";
import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, ArrowClockwise, CalendarDots, Clock, Coins, Crown, LockKey, PawPrint, Skull, Sword, Trophy } from "@phosphor-icons/react";
import { resolveAppLanguage } from "@/i18n/settings";
import { useAuth } from "@/context/AuthContext";
import { armoryCopy, classColors } from "@/lib/armory/copy";
import { startArmoryPolling } from "@/lib/armory/refresh";
import { rankingCopy } from "@/lib/rankings/copy";
import { parseRankingQuery, playedTime, rankingMetrics, type MonthlyRanking, type RankingMetric } from "@/lib/rankings/protocol";
import styles from "./MonthlyLeaderboards.module.css";
const icons = { pvp: Sword, creatures: PawPrint, bosses: Skull, votes: Coins, playtime: Clock };
export function MonthlyLeaderboards({ currentMonth }: { currentMonth: string }) {
  const { i18n } = useTranslation(), language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language), c = rankingCopy[language];
  const { accessToken, isAuthReady, logout } = useAuth(), router = useRouter(), params = useSearchParams();
  let metric: RankingMetric = "bosses", month = currentMonth, invalid = false;
  try { ({ metric, month } = parseRankingQuery(params, new Date(`${currentMonth}-15T00:00:00Z`))); }
  catch { invalid = true; }
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: MonthlyRanking; error?: string }>({ key: "" });
  const token = metric === "votes" ? accessToken : null;
  const key = `${metric}:${month}:${token || "public"}`, locked = metric === "votes" && (!isAuthReady || !accessToken);
  useEffect(() => {
    if (invalid || locked) return;
    return startArmoryPolling<MonthlyRanking>(async signal => {
      const response = await fetch(`/api/rankings?${new URLSearchParams({ category: metric, month })}`, { signal, cache: "no-store", headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const body = await response.json();
      if (!response.ok) throw new Error(body.code || "temporarily_unavailable");
      if (body.metric !== metric || body.month !== month || !Array.isArray(body.entries) || body.entries.length > 10) throw new Error("invalid_data");
      return body as MonthlyRanking;
    }, response => setResult(response.ok ? { key, data: response.data } : { key, error: response.code }), undefined, ["invalid_request", "not_ready", "session_expired", "account_unlinked"]);
  }, [key, metric, month, token, locked, invalid, attempt]);
  const data = result.key === key ? result.data : undefined, error = result.key === key ? result.error : undefined;
  const CategoryIcon = icons[metric];
  const labelMonth = (value: string) => new Date(`${value}-01T00:00:00Z`).toLocaleDateString(language, { month: "long", year: "numeric", timeZone: "UTC" });
  const choose = (category: RankingMetric, value: string) => router.replace(`/armeria/clasificaciones?${new URLSearchParams({ category, month: value })}`, { scroll: false });
  const pending = error === "not_ready" || data?.state === "tracking_pending", before = data?.state === "before_tracking";
  const expired = error === "session_expired", login = locked || expired;
  const loading = !invalid && !login && !data && !error;
  const title = invalid ? c.invalid : login ? c.login : pending ? c.pending : before ? c.before : error ? c.error : c.empty;
  const body = login ? c.loginBody : pending ? c.pendingBody : before ? c.beforeBody : error ? c.errorBody : c.emptyBody;
  return <div className={styles.page}>
    <Link href="/armeria" className={styles.back}><ArrowLeft size={17}/>{c.back}</Link>
    <header className={styles.hero}><div><p className={styles.eyebrow}>{c.eyebrow}</p><h1>{c.title}</h1><p className={styles.intro}>{c.intro}</p></div><div className={styles.emblem} aria-hidden="true"><Trophy size={68} weight="duotone"/><span>TOP <strong>10</strong></span></div></header>
    <div className={styles.categories} role="group" aria-label={c.title}>{rankingMetrics.map(category => { const Icon = icons[category]; return <button key={category} type="button" aria-pressed={metric === category} onClick={() => choose(category, month)}><Icon size={23} weight="duotone"/>{c.categories[category]}</button>; })}</div>
    <section className={styles.board} aria-labelledby="ranking-heading" aria-busy={loading}>
      <header className={styles.boardHeader}><div className={styles.categoryHeading}><CategoryIcon size={30} weight="duotone"/><div><h2 id="ranking-heading">{c.categories[metric]} <span>Top 10</span></h2><p>{c.descriptions[metric]}</p></div></div><label className={styles.month}><span><CalendarDots size={16}/>{c.month}</span><select aria-label={c.month} value={month} onChange={event => choose(metric, event.target.value)}>{(data?.months || [month]).map(value => <option key={value} value={value}>{labelMonth(value)}{value === currentMonth ? ` · ${c.current}` : ""}</option>)}</select></label></header>
      <div className={styles.period}><span>{labelMonth(month)}</span><span>{month === currentMonth && <i aria-hidden="true"/>}{month === currentMonth ? c.current : c.calendar}</span></div>
      {!!data?.entries.length && !login && !invalid ? <ol className={styles.entries} aria-label={`${c.categories[metric]} · ${labelMonth(month)}`}>{data.entries.map(entry => {
        const score = metric === "playtime" ? playedTime(entry.score, language) : BigInt(entry.score).toLocaleString(language);
        const identity = <><strong>{entry.name || c.accountFallback}</strong><span>{metric === "votes" ? c.account : armoryCopy[language].classes[entry.classId || 0] || c.character}</span></>;
        const fill = Number(BigInt(entry.score) * BigInt(100) / BigInt(data.entries[0].score));
        return <li key={entry.rank} data-rank={entry.rank} style={{ "--class-color": classColors[entry.classId || 0] || "#d2ba92", "--score-fill": `${fill}%`, "--row-delay": `${(entry.rank - 1) * 30}ms` } as CSSProperties}>
          <span className={styles.rank} aria-label={`${c.position} ${entry.rank}`}>{entry.rank === 1 ? <Crown size={24} weight="duotone"/> : String(entry.rank).padStart(2, "0")}</span>
          <div className={styles.identity}>{entry.guid ? <Link href={`/armeria/personaje/new/${entry.guid}`}>{identity}</Link> : <div>{identity}</div>}<span className={styles.bar} aria-hidden="true"/></div><div className={styles.score}><strong>{score}</strong><span>{c.units[metric]}</span></div>
        </li>;
      })}</ol> : <div className={styles.empty} role="status">{loading ? <><span className={styles.spinner}/><p>{c.loading}</p></> : <><span className={styles.emptyIcon}>{login ? <LockKey size={35} weight="duotone"/> : <CategoryIcon size={38} weight="duotone"/>}</span><h3>{title}</h3>{!invalid && <p>{body}</p>}{login && isAuthReady && <Link onClick={expired ? logout : undefined} href={`/login?next=${encodeURIComponent(`/armeria/clasificaciones?category=votes&month=${month}`)}`}>{c.loginAction}<ArrowRight size={17}/></Link>}{!!error && !login && <button type="button" onClick={() => setAttempt(value => value + 1)}><ArrowClockwise size={16}/>{c.refresh}</button>}</>}</div>}
      <footer className={styles.footer}><p>{c.calendar} · {c.rules}</p>{metric === "bosses" && <p>{c.bossNote}</p>}{metric === "votes" && <p>{c.voteNote}</p>}{data?.trackingSince && <p>{c.since} <time dateTime={data.trackingSince}>{new Date(data.trackingSince).toLocaleString(language, { timeZone: "UTC" })} UTC</time></p>}{data?.lastRecordedAt && month === currentMonth && Date.parse(data.fetchedAt) - Date.parse(data.lastRecordedAt) > 180000 && <p role="status">{c.stale}</p>}{data && <div className={styles.updated}><span>{c.updated}: <time dateTime={data.fetchedAt}>{new Date(data.fetchedAt).toLocaleTimeString(language)}</time></span><button type="button" onClick={() => setAttempt(value => value + 1)}><ArrowClockwise size={15}/>{c.refresh}</button></div>}</footer>
    </section>
  </div>;
}
