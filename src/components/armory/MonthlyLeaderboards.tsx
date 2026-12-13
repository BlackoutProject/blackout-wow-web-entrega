"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, ArrowClockwise, Clock, Coins, Crown, LockKey, PawPrint, Skull, Sword, Trophy } from "@phosphor-icons/react";
import { resolveAppLanguage } from "@/i18n/settings";
import { useAuth } from "@/context/AuthContext";
import { armoryCopy, classColors } from "@/lib/armory/copy";
import { startArmoryPolling } from "@/lib/armory/refresh";
import { rankingCopy } from "@/lib/rankings/copy";
import { hasLifetime, previousRankingMonth, prizeCalendar } from "@/lib/rankings/protocol";
import { advanceRankingMonth, monthBounds, monthOptions, parseRankingQuery, playedTime, rankingMetrics, rankingPath, trackingDelayed, type MonthlyRanking, type RankingMetric } from "@/lib/rankings/protocol";
import { worldBossName } from "@/lib/rankings/boss-catalog";
import { WorldBossRoster } from "./WorldBossRoster";
import { RankingMonthPicker } from "./RankingMonthPicker";
import styles from "./MonthlyLeaderboards.module.css";
const icons = { pvp: Sword, creatures: PawPrint, bosses: Skull, votes: Coins, playtime: Clock };
export function MonthlyLeaderboards({ serverTime }: { serverTime: string }) {
  const { i18n } = useTranslation(), language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language), c = rankingCopy[language];
  const { accessToken, isAuthReady, logout, refreshSession } = useAuth(), params = useSearchParams();
  const [currentMonth, setCurrentMonth] = useState(serverTime.slice(0, 7));
  const offset = useRef(0);
  useEffect(() => {
    offset.current = Date.parse(serverTime) - Date.now();
    let active = serverTime.slice(0, 7);
    let timer: ReturnType<typeof setTimeout>;
    function checkMonth() {
      clearTimeout(timer);
      if (document.visibilityState === "hidden") return;
      const url = new URL(window.location.href);
      const now = new Date(Date.now() + offset.current);
      const next = advanceRankingMonth(url, active, now);
      if (active !== next) {
        active = next;
        if (url.href !== window.location.href) window.history.replaceState(null, "", url);
        setCurrentMonth(next);
      }
      timer = setTimeout(checkMonth, Math.min(60_000, monthBounds(active).end.getTime() - now.getTime()));
    }
    checkMonth();
    document.addEventListener("visibilitychange", checkMonth);
    window.addEventListener("pageshow", checkMonth);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", checkMonth);
      window.removeEventListener("pageshow", checkMonth);
    };
  }, [serverTime]);
  let metric: RankingMetric = rankingMetrics[0], month = currentMonth, invalid = false, scope: "total" | undefined;
  try { ({ metric, month, scope } = parseRankingQuery(params, new Date(`${currentMonth}-15T00:00:00Z`), rankingMetrics[0])); }
  catch { invalid = true; }
  const total = scope === "total";
  const returnMonth = useRef<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: MonthlyRanking; error?: string }>({ key: "" });
  const token = metric === "votes" ? accessToken : null;
  const key = `${metric}:${scope || month}:${token || "public"}`, locked = metric === "votes" && (!isAuthReady || !accessToken);
  useEffect(() => {
    if (invalid || locked) return;
    return startArmoryPolling<MonthlyRanking>(async signal => {
      const query = new URLSearchParams(total ? { category: metric, scope: "total" } : { category: metric, month });
      const response = await fetch(`/api/rankings?${query}`, { signal, cache: "no-store", headers: token ? { Authorization: `Bearer ${token}` } : {} });
      const date = Date.parse(response.headers.get("date") || "");
      if (!signal.aborted && Number.isFinite(date)) offset.current = date - Date.now();
      const body = await response.json();
      if (!signal.aborted && token && response.status === 401 && body.code === "session_expired") {
        await refreshSession(token);
        throw new Error("temporarily_unavailable");
      }
      if (!response.ok) throw new Error(body.code || "temporarily_unavailable");
      if (body.metric !== metric || (body.coverage === "lifetime") !== total || (!total && body.month !== month) ||
        !Array.isArray(body.entries) || body.entries.length > 10) throw new Error("invalid_data");
      return body as MonthlyRanking;
    }, response => setResult(previous => {
      if (response.ok) return { key, data: response.data };
      if (response.code === "unavailable" && previous.key === key && previous.data?.entries.length && metric !== "votes")
        return { ...previous, error: response.code };
      return { key, error: response.code };
    }), undefined, ["invalid_request", "not_ready", "session_expired", "account_unlinked"]);
  }, [key, metric, month, token, locked, invalid, attempt, total, refreshSession]);
  const data = result.key === key ? result.data : undefined, error = result.key === key ? result.error : undefined;
  const CategoryIcon = icons[metric];
  const labelMonth = (value: string) => new Date(`${value}-01T00:00:00Z`).toLocaleDateString(language, { month: "long", year: "numeric", timeZone: "UTC" });
  const choose = (category: RankingMetric, value: string) => window.history.replaceState(null, "", rankingPath(category, value, currentMonth));
  const months = monthOptions(data?.months.at(-1) ?? null, month, new Date(currentMonth + "-01T00:00:00Z"));
  const pending = error === "not_ready" || data?.state === "tracking_pending", before = data?.state === "before_tracking";
  const expired = error === "session_expired", login = locked || expired;
  const loading = !invalid && !login && !data && !error;
  const delayed = !!data && trackingDelayed(data);
  const missingBossHistory = metric === "bosses" && !!data && !data.entries.length &&
    (data.coverage === "recorded_encounters" || data.state !== "ready" || delayed);
  const disconnected = missingBossHistory && data.bossFeedAvailable === false;
  const missingClose = month < currentMonth && data?.prize?.status === "unconfirmed" && !data.entries.length;
  const title = invalid ? c.invalid : login ? c.login : missingBossHistory ? c.bossEmpty : missingClose ? c.missingClose : pending ? c.pending : before ? c.before : error ? c.error : c.empty;
  const body = login ? c.loginBody : missingBossHistory ? total ? c.bossNoHistory : c.bossEmptyBody.replace("{month}", labelMonth(month)) : missingClose ? c.closeBody : pending ? c.pendingBody : before ? c.beforeBody : error ? c.errorBody : total ? c.emptyTotal : c.emptyBody;
  const archived = data?.coverage === "new_characters", sampled = data?.coverage === "counter_samples";
  const honor = metric === "pvp" && (total || archived || sampled);
  const totalBody = metric === "pvp" ? c.pvpTotal : metric === "bosses" ? c.bossTotal : c.totalBody;
  const totalRule = metric === "pvp" ? c.pvpRule : metric === "bosses" ? c.bossRule : c.totalRule;
  const formatUTC = (value: string) => new Date(value).toLocaleString(language, {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: "UTC"
  }) + " UTC";
  const partial = data?.state === "partial";
  const previous = previousRankingMonth(currentMonth);
  const prize = !total && !invalid && month >= "2026-11" && !(metric === "bosses" && !data?.entries.length) ? prizeCalendar(month) : null;
  const awardDate = prize ? new Date(prize.awardAt).toLocaleDateString(language, {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC"
  }) : "";
  const tracked = data?.coverage === "tracked_activity" && !!data.trackingSince && !!data.lastRecordedAt;
  const status = missingBossHistory ? c.bossPending : pending || before ? c.noHistory : delayed || (data && error) ? c.paused :
    partial ? c.partial : !data || month !== currentMonth ? c.calendar : c.current;
  return <div className={styles.page}>
    <Link href="/armeria" className={styles.back}><ArrowLeft size={17}/>{c.back}</Link>
    <header className={styles.hero}><div><p className={styles.eyebrow}>{c.eyebrow}</p><h1>{c.title}</h1><p className={styles.intro}>{c.intro}</p></div><div className={styles.emblem} aria-hidden="true"><Trophy size={68} weight="duotone"/><span>{total || (data?.state === "ready" && data.entries.length) ? <>TOP <strong>10</strong></> : month}</span></div></header>
    <div className={styles.categories} role="group" aria-label={c.title}>{rankingMetrics.map(category => { const Icon = icons[category]; return <button key={category} type="button" aria-pressed={metric === category} onClick={() => choose(category, month)}><Icon size={23} weight="duotone"/>{c.categories[category]}</button>; })}</div>
    <section className={styles.board} aria-labelledby="ranking-heading" aria-busy={loading}>
      <header className={styles.boardHeader}><div className={styles.categoryHeading}><CategoryIcon size={30} weight="duotone"/><div><h2 id="ranking-heading">{c.categories[metric]} {!!data?.entries.length && <span>{partial ? c.provisional : "Top 10"}</span>}</h2><p>{total ? totalBody : honor ? c.honor : c.descriptions[metric]}</p></div></div>
        <div className={styles.filters}>
          {hasLifetime(metric) && <div role="group" aria-label={c.categories[metric]} className={styles.switcher}>
            <button type="button" aria-pressed={!total} onClick={() => total && choose(metric, returnMonth.current ?? currentMonth)}>{c.monthly}</button>
            <button type="button" aria-pressed={total} onClick={() => {
              if (total) return;
              returnMonth.current = month === currentMonth ? null : month;
              window.history.replaceState(null, "", "/armeria/clasificaciones?category=" + metric + "&scope=total");
            }}>{metric === "pvp" ? c.record : metric === "bosses" ? c.history : c.total}</button>
          </div>}
          {!total && <RankingMonthPicker key={metric} language={language} value={month} current={currentMonth}
            months={months} onSelect={value => choose(metric, value)}/>}
        </div>
      </header>
      {prize && <div className={styles.prize}>
        <div><span>{c.gameMonth}</span><strong>{labelMonth(month)}</strong></div>
        <div><span>{c.award}</span><strong><time dateTime={prize.awardAt}>{awardDate}</time></strong></div>
        <button type="button" onClick={() => choose(metric, month === currentMonth ? previous : currentMonth)}>
          {month === currentMonth ? <><ArrowLeft size={16}/>{c.previous.replace("{month}", labelMonth(previous))}</> : <>{c.returnLive}<ArrowRight size={16}/></>}
        </button>
      </div>}
      <div className={styles.period}><span>{total ? metric === "bosses" ? c.history : data?.characterCount ? c.snapshot : c.lastSample : prize ? c.standings : labelMonth(month)}</span><span>
        {total ? metric === "bosses" ? status : data?.lastRecordedAt && <time dateTime={data.lastRecordedAt}>{formatUTC(data.lastRecordedAt)}</time> :
          data?.prize?.status === "winner" && !error ? <><Trophy size={16} weight="duotone"/>{c.winner} · {data.prize.winner?.name || data.prize.winner?.alias || c.accountFallback}</> :
          data?.prize?.status === "unconfirmed" && !missingBossHistory ? c.unconfirmed : <>{status === c.current && <i aria-hidden="true"/>}{status}</>}
      </span></div>
      {data && (archived || sampled) && data.lastRecordedAt && <div className={styles.coverage} role="status">
        <Clock size={20} weight="duotone"/>
        <div><strong>{archived ? c.snapshot : c.lastSample} <time dateTime={data.lastRecordedAt}>{formatUTC(data.lastRecordedAt)}</time></strong>
          <p>{archived ? c.newOnly.replace("{count}", String(data.characterCount)) : partial && data.trackingSince ? c.samples.replace("{date}", formatUTC(data.trackingSince)) : c.cadence}</p>
        </div>
      </div>}
      {tracked && data.trackingSince && data.lastRecordedAt && <div className={styles.coverage}>
        <Clock size={20} weight="duotone"/>
        <div><strong>{c.trackedPeriod}</strong><p><time dateTime={data.trackingSince}>{formatUTC(data.trackingSince)}</time> – <time dateTime={data.lastRecordedAt}>{formatUTC(data.lastRecordedAt)}</time></p></div>
      </div>}
      {data && error && <p className={styles.warning} role="status">{c.offline}</p>}
      {delayed && <p className={styles.warning} role="status">{c.stale}</p>}
      {!!data?.entries.length && !login && !invalid ? <ol className={styles.entries} data-metric={metric} aria-label={`${c.categories[metric]} · ${total ? c.total : labelMonth(month)}`}>{data.entries.map(entry => {
        const score = metric === "playtime" ? playedTime(entry.score, language) : BigInt(entry.score).toLocaleString(language);
        const subtitle = metric === "votes" ? [c.account, entry.alias].filter(Boolean).join(" · ")
          : armoryCopy[language].classes[entry.classId || 0] || c.character;
        const identity = <><strong>{entry.name || c.accountFallback}</strong><span>{subtitle}</span></>;
        const fill = Number(BigInt(entry.score) * BigInt(100) / BigInt(data.entries[0].score));
        return <li key={entry.rank} data-rank={entry.rank} style={{ "--class-color": classColors[entry.classId || 0] || "#d2ba92", "--score-fill": `${fill}%`, "--row-delay": `${(entry.rank - 1) * 30}ms` } as CSSProperties}>
          <span className={styles.rank} aria-label={`${c.position} ${entry.rank}`}>{entry.rank === 1 && !partial ? <Crown size={24} weight="duotone"/> : String(entry.rank).padStart(2, "0")}</span>
          <div className={styles.identity}>{entry.guid ? <Link href={`/armeria/personaje/new/${entry.guid}`}>{identity}</Link> : <div>{identity}</div>}<span className={styles.bar} aria-hidden="true"/>
            {metric === "bosses" && !!entry.bossKills?.length && <details className={styles.breakdown}>
              <summary>{c.breakdown}</summary>
              <ul>{entry.bossKills.map(boss => <li key={boss.entry}>{worldBossName(boss.entry)} <b>×{BigInt(boss.kills).toLocaleString(language)}</b></li>)}</ul>
            </details>}
          </div><div className={styles.score}><strong>{score}</strong><span>{honor ? c.honorUnit : c.units[metric]}</span></div>
        </li>;
      })}</ol> : missingBossHistory ? <div className={styles.coverage} role="status">
        <Skull size={23} weight="duotone"/>
        <div><strong>{disconnected ? c.bossDisconnected : title}</strong><p>{disconnected ? c.bossDisconnectedBody : body}</p>
        </div>
      </div> : <div className={styles.empty} role="status">{loading ? <><span className={styles.spinner}/><p>{c.loading}</p></> : <><span className={styles.emptyIcon}>{login ? <LockKey size={35} weight="duotone"/> : <CategoryIcon size={38} weight="duotone"/>}</span><h3>{title}</h3>{!invalid && <p>{body}</p>}{login && isAuthReady && <Link onClick={expired ? logout : undefined} href={`/login?next=${encodeURIComponent(rankingPath("votes", month, currentMonth))}`}>{c.loginAction}<ArrowRight size={17}/></Link>}{!!error && !login && <button type="button" onClick={() => setAttempt(value => value + 1)}><ArrowClockwise size={16}/>{c.refresh}</button>}</>}</div>}
      {metric === "bosses" && !invalid && <WorldBossRoster language={language} showAll={missingBossHistory}/>}
      <footer className={styles.footer}>
        <p>{total || missingBossHistory ? totalRule : c.reset} {c.rules}</p>
        {metric === "bosses" && !total && !!data?.entries.length && <p>{partial ? c.bossPartial : c.bossNote}</p>}
        {metric === "votes" && !login && <p>{c.voteNote}</p>}
        {data?.voterRoster === "unavailable" && <p role="status">{c.rosterError}</p>}
        {data?.voterRoster === "2026-12-12" && <p>{c.rosterDate} <time dateTime={data.voterRoster}>
          {new Date(data.voterRoster).toLocaleDateString(language, { dateStyle: "long", timeZone: "UTC" })}
        </time></p>}
        {sampled && partial && <p>{c.cadence}</p>}
        {data && ((!archived && !data.characterCount) || error) && <div className={styles.updated}>
          <span>{c.updated} <time dateTime={data.fetchedAt}>{formatUTC(data.fetchedAt)}</time></span>
          <button type="button" onClick={() => setAttempt(value => value + 1)}><ArrowClockwise size={15}/>{c.refresh}</button>
        </div>}
      </footer>
    </section>
  </div>;
}
