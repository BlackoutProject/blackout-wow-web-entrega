"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, ArrowClockwise, CalendarDots, CaretDown, Clock, Info, Shield, PawPrint, Sword, Trophy } from "@phosphor-icons/react";
import { publicLanguage } from "@/i18n/public-paths";
import { resolveAppLanguage } from "@/i18n/settings";
import { armoryCopy, classColors } from "@/lib/armory/copy";
import { startArmoryPolling } from "@/lib/armory/refresh";
import { rankingCopy } from "@/lib/rankings/copy";
import { firstCompetition, previousRankingMonth, prizeCalendar, type LifetimeMetric } from "@/lib/rankings/protocol";
import { advanceRankingMonth, monthBounds, monthOptions, parseRankingQuery, playedTime, rankingMetrics, rankingPath, trackingDelayed, type MonthlyRanking, type RankingMetric } from "@/lib/rankings/protocol";
import { VoteTokenIcon } from "../VoteTokenIcon";
import { RankingMonthPicker } from "./RankingMonthPicker";
import styles from "./MonthlyLeaderboards.module.css";
const icons = { pvp: Sword, creatures: PawPrint, playtime: Clock };
export function MonthlyLeaderboards({ serverTime }: { serverTime: string }) {
  const { i18n } = useTranslation(), language = resolveAppLanguage(i18n.resolvedLanguage || i18n.language), c = rankingCopy[language];
  const params = useSearchParams();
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
  // Page-local language selection is not part of the rankings API.
  const filters = new URLSearchParams(params);
  const explicitLanguage = publicLanguage("/armeria/clasificaciones", filters);
  if (explicitLanguage) filters.delete("lang");
  try { ({ metric, month, scope } = parseRankingQuery(filters, new Date(`${currentMonth}-15T00:00:00Z`), rankingMetrics[0])); }
  catch { invalid = true; }
  const total = scope === "total";
  const [returnMonth, setReturnMonth] = useState<string | null>(null);
  const selectedMonth = total ? returnMonth ?? currentMonth : month;
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (metric !== "votes" || invalid || (!total && month !== currentMonth)) return;
    let channel: BroadcastChannel;
    let timer: number | undefined;
    try { channel = new BroadcastChannel("blackout-vote-coins"); }
    catch { return; } // Regular polling still works when cross-tab messages are disabled.
    channel.onmessage = ({ data }) => {
      if (data !== "changed") return;
      window.clearTimeout(timer);
      // Wait out the five-second shared board cache. Never trust a client score.
      timer = window.setTimeout(() => {
        if (document.visibilityState === "visible") setAttempt(value => value + 1);
      }, 5200);
    };
    return () => { window.clearTimeout(timer); channel.close(); };
  }, [metric, invalid, total, month, currentMonth]);
  const [result, setResult] = useState<{ key: string; attempt: number; data?: MonthlyRanking; error?: string }>({ key: "", attempt: 0 });
  const key = `${metric}:${scope || month}`;
  useEffect(() => {
    if (invalid) return;
    return startArmoryPolling<MonthlyRanking>(async signal => {
      const query = new URLSearchParams(total ? { category: metric, scope: "total" } : { category: metric, month });
      const read = () => fetch(`/api/rankings?${query}`, { signal, cache: "no-store", credentials: "omit" });
      // The polling deadline also covers the single retry.
      let response = await read().catch(() => null);
      if (!response || [502, 503, 504].includes(response.status)) {
        signal.throwIfAborted();
        await new Promise(resolve => setTimeout(resolve, 400));
        signal.throwIfAborted();
        response = await read();
      }
      const date = Date.parse(response.headers.get("date") || "");
      if (!signal.aborted && Number.isFinite(date)) offset.current = date - Date.now();
      const body = await response.json();
      if (!response.ok) throw new Error(body.code || "temporarily_unavailable");
      if (body.metric !== metric || (metric === "playtime" && body.groupBy !== "account") ||
        (body.coverage === "lifetime") !== total || (!total && body.month !== month) ||
        (metric === "votes" && body.voteCoins) ||
        !Array.isArray(body.entries) || body.entries.length > 10) throw new Error("invalid_data");
      return body as MonthlyRanking;
    }, response => setResult(previous => {
      if (response.ok) return { key, attempt, data: response.data };
      if (response.code === "unavailable" && previous.key === key && previous.data?.entries.length)
        return { ...previous, attempt, error: response.code };
      return { key, attempt, error: response.code };
    }), undefined, ["invalid_request", "not_ready"]);
  }, [key, metric, month, invalid, attempt, total]);
  const data = result.key === key ? result.data : undefined, error = result.key === key ? result.error : undefined;
  const CategoryIcon = metric === "votes" ? null : icons[metric];
  const labelMonth = (value: string) => new Date(`${value}-01T00:00:00Z`).toLocaleDateString(language, { month: "long", year: "numeric", timeZone: "UTC" });
  const navigate = (path: string) => {
    const url = new URL(path, window.location.origin);
    if (explicitLanguage) url.searchParams.set("lang", explicitLanguage);
    window.history.replaceState(null, "", url);
  };
  const choose = (category: RankingMetric, value: string) => navigate(rankingPath(category, value, currentMonth));
  const chooseRecord = (category: LifetimeMetric) =>
    navigate("/armeria/clasificaciones?category=" + category + "&scope=total");
  const months = monthOptions(data?.months.at(-1) ?? null, month, new Date(currentMonth + "-01T00:00:00Z"));
  const pending = error === "not_ready" || data?.state === "tracking_pending", before = data?.state === "before_tracking";
  const loading = !invalid && !data && !error;
  const refreshing = result.key === key && result.attempt !== attempt;
  const delayed = !!data && trackingDelayed(data);
  const missingClose = month < currentMonth && data?.prize?.status === "unconfirmed" && !data.entries.length;
  const recovering = metric === "votes" && !!data?.voteArchivePending;
  const voteStart = recovering && data.voteCoverageStart;
  const archiveOnly = !!voteStart && !total && month < voteStart.slice(0, 7);
  const coverageText = voteStart ? c.voteSync.replace("{date}", new Date(voteStart).toLocaleDateString(language, {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC"
  })) : c.voteArchive;
  const credits = metric === "votes" && data?.voteBasis === "credits";
  const unit = credits ? "Vote Tokens" : c.column[metric];
  const hasPicker = !total && months.length > 1;
  const [title, body] = invalid ? [c.invalid, ""] :
    archiveOnly ? [c.before, c.voteArchive] :
    missingClose ? [c.missingClose, c.closeBody] :
    pending ? [c.pending, metric === "votes" ? c.votePending : c.pendingBody] :
    before ? [c.before, c.beforeBody] :
    error ? [c.error, c.errorBody] :
    metric === "votes" ? [c.noRecentVotes, recovering ? coverageText : ""] :
    [c.empty, total ? c.emptyTotal : c.emptyBody];
  const archived = data?.coverage === "new_characters", sampled = data?.coverage === "counter_samples";
  const verified = data?.coverage === "verified_counts";
  const honor = metric === "pvp" && data?.coverage !== "tracked_activity";
  const overview = metric === "playtime" ? c.hoursNote :
    credits ? c.overview.credits : honor ? c.overview.honor : c.overview[metric];
  const scoring = metric === "pvp" ? (honor ? c.honorDetail : c.pvpDetail) :
    metric === "creatures" ? c.creaturesDetail : credits ? c.creditsRule : metric === "votes" ? c.voteSyncDetail : c.accountNote;
  const formatUTC = (value: string) => new Date(value).toLocaleString(language, {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: "UTC"
  }) + " UTC";
  const partial = data?.state === "partial";
  const limitedHours = metric === "playtime" && data?.entries.some(entry => entry.minimum);
  const previous = previousRankingMonth(currentMonth);
  const prize = !total && !invalid && month >= firstCompetition ? prizeCalendar(month) : null;
  const { start } = monthBounds(month);
  const awardDate = prize ? new Date(prize.awardAt).toLocaleDateString(language, {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC"
  }) : "";
  const tracked = data?.coverage === "tracked_activity" && !!data.trackingSince && !!data.lastRecordedAt;
  const hasScores = !invalid && !!data?.entries.length;
  const voteTable = metric === "votes";
  const showTable = data && hasScores;
  const byAccount = metric === "playtime" || metric === "votes";
  const winner = !error && data?.prize?.status === "winner" ? data.prize.winner : null;
  const cut = data?.trackingSince && formatUTC(data.trackingSince);
  const stamp = data?.lastRecordedAt;
  const readings = data?.entries.filter(entry => entry.recordedAt) ?? [];
  const mixedDates = new Set(readings.map(entry => entry.recordedAt)).size > 1;
  const showRecorded = stamp && !mixedDates && Math.abs(Date.parse(stamp) - Date.parse(data.fetchedAt)) >= 60_000;
  const lateStart = verified && data?.trackingSince && data.entries.some(entry =>
    entry.countedFrom === data.trackingSince && Date.parse(entry.countedFrom) > start.getTime());
  const gap = total ? c.partialTotal : lateStart && data.trackingSince
    ? c.lateStart.replace("{date}", new Date(data.trackingSince).toLocaleDateString(language, {
        day: "numeric", month: "long", timeZone: "UTC"
      })) : c.partialMonth;
  const periodFormat = new Intl.DateTimeFormat(language, {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC"
  });
  const explanation = archived ? c.newOnly.replace("{count}", String(data?.characterCount)) :
    verified && cut ? c.basis.replace("{date}", cut) :
    !total && metric === "playtime" && month === "2026-12" && partial && cut ? c.hoursPartial.replace("{date}", cut) :
    sampled && partial && cut ? c.samples.replace("{date}", cut) : null;
  const coverageNote = recovering && voteStart && !credits ? coverageText :
    explanation ?? (partial ? gap : null);

  return <div className={styles.page} data-category={metric}>
    <header className={styles.hero}>
      <Link href="/armeria" className={styles.back}><ArrowLeft size={16} aria-hidden/>{c.back}</Link>
      <p className={styles.eyebrow}><Trophy size={20} weight="duotone" aria-hidden/>{c.eyebrow}</p>
      <h1>{c.title}</h1>
    </header>
    <div className={styles.categories} role="group" aria-label={c.title}>
      {rankingMetrics.map(category => {
        const select = () => total ? chooseRecord(category) : choose(category, month);
        if (category === "votes") return <VoteTokenIcon key={category} size={23} language={language}
          category={{ selected: metric === category, select }}>{c.categories.votes}</VoteTokenIcon>;
        const Icon = icons[category];
        return <button key={category} type="button" aria-pressed={metric === category} onClick={select}>
          <Icon size={23} weight="duotone" aria-hidden/>{c.categories[category]}
        </button>;
      })}
    </div>
    <section className={styles.board} aria-labelledby="ranking-heading" aria-busy={loading || refreshing}>
      <header className={styles.boardHeader}>
        <div className={styles.categoryHeading}>
          <h2 id="ranking-heading">{c.top} <span aria-hidden="true">·</span> {c.categories[metric]}</h2>
          {data && !invalid && <p className={styles.overview}>{overview}</p>}
          {!invalid && !total && <div className={styles.period}>
            {!hasPicker && <span><CalendarDots size={18} aria-hidden/>{labelMonth(month)}</span>}
            {prize && (month !== currentMonth || months.includes(previous)) &&
              <button type="button" onClick={() => choose(metric, month === currentMonth ? previous : currentMonth)}>
                {month === currentMonth ? <><ArrowLeft size={16}/>{c.previous.replace("{month}", labelMonth(previous))}</> : <>{c.returnLive}<ArrowRight size={16}/></>}
              </button>}
          </div>}
        </div>
        <div className={styles.filters}>
          <div role="group" aria-label={c.instructions} className={styles.switcher}>
            <button type="button" aria-pressed={!total} onClick={() => total && choose(metric, selectedMonth)}>
              {selectedMonth === currentMonth ? c.thisMonth : c.monthly}
            </button>
            <button type="button" aria-pressed={total} onClick={() => {
              if (total) return;
              setReturnMonth(month === currentMonth ? null : month);
              chooseRecord(metric);
            }}>{c.total}</button>
          </div>
          {hasPicker && <RankingMonthPicker key={metric} language={language} value={month} current={currentMonth}
            months={months} onSelect={value => choose(metric, value)}/>}
        </div>
      </header>
      {winner && <p className={styles.winner}><Trophy size={19} weight="fill" aria-hidden/>{c.winner} · {winner.name || c.accountFallback}</p>}
      {data && error ? <p className={styles.warning} role="status">{c.offline}</p> :
        delayed && <p className={styles.warning} role="status">{c.stale}</p>}
      {showTable ? <>
        <div className={styles.columns} aria-hidden="true">
          <span>#</span><span>{byAccount ? c.account : c.character}</span><span>{unit}</span>
        </div>
        <ol className={styles.entries} data-metric={metric} aria-label={`${c.categories[metric]} · ${total ? c.total : labelMonth(month)}`}>
          {data.entries.map(entry => {
            const score = metric === "playtime" ? playedTime(entry.score, language) : BigInt(entry.score).toLocaleString(language);
            const subtitle = entry.classId ? armoryCopy[language].classes[entry.classId] : null;
            const identity = <><strong>{entry.name || c.accountFallback}</strong>{subtitle && <span>{subtitle}</span>}</>;
            const fill = Number(BigInt(entry.score) * BigInt(100) / BigInt(data.entries[0].score));
            return <li key={entry.rank} data-rank={entry.rank} style={{
              "--class-color": classColors[entry.classId || 0] || "#d2ba92",
              "--score-fill": `${fill}%`, "--row-delay": `${(entry.rank - 1) * 24}ms`
            } as CSSProperties}>
              <span className={styles.rank}>
                {entry.rank <= 3 && <Shield size={42} weight="duotone" aria-hidden/>}
                <span className={styles.sr}>{c.position} </span>{entry.rank}
              </span>
              <div className={styles.identity}>
                {entry.guid ? <Link href={`/armeria/personaje/new/${entry.guid}`}>{identity}</Link> : <div>{identity}</div>}
                <span className={styles.bar} aria-hidden="true"/>
              </div>
              <div className={styles.score}>
                <strong>{score}</strong>
                <span className={styles.sr}> {unit}</span>
              </div>
            </li>;
          })}
        </ol>
        <div className={styles.coverage}>
          <details key={key}>
            <summary><Info size={17} aria-hidden/>{c.calculation}<CaretDown size={14} aria-hidden/></summary>
            <div>
              <p>{scoring}</p>
              {coverageNote && <p>{coverageNote}</p>}
              {limitedHours && <p>{c.hourBounds}</p>}
              {prize && (data.prize?.status === "unconfirmed" ? <p>{c.unconfirmed}</p> :
                month === currentMonth && <p>{c.award} · <time dateTime={prize.awardAt}>{awardDate}</time></p>)}
              <details className={styles.records}>
                <summary>{c.records}<CaretDown size={14} aria-hidden/></summary>
                <div>
                  <p>{c.rules}</p>
                  {voteTable && <p>{c.accountNote} {c.voteEligibility}</p>}
                  {data.voterRoster && data.voterRoster !== "live" && <p>{c.rosterDate} <time dateTime={data.voterRoster}>
                    {new Date(data.voterRoster).toLocaleDateString(language, { dateStyle: "long", timeZone: "UTC" })}
                  </time></p>}
                  <p>{total ? c.totalRule : c.start + " " + (partial ? c.noPrize : c.reset)}</p>
                  {tracked && cut && stamp && <p>{c.trackedPeriod} · {cut} – {formatUTC(stamp)}</p>}
                  {(verified || mixedDates) && readings.length > 0 && <>
                    <h3 className={styles.periodTitle}>{byAccount ? c.accountPeriods : c.periods}</h3>
                    <dl className={styles.readings}>
                      {readings.map(entry => entry.recordedAt && <div key={entry.rank}>
                        <dt>{entry.name || c.accountFallback}</dt>
                        <dd>
                          {entry.countedFrom && <><time dateTime={entry.countedFrom}>{periodFormat.format(new Date(entry.countedFrom))}</time> – </>}
                          <time dateTime={entry.recordedAt}>{byAccount ? formatUTC(entry.recordedAt) : periodFormat.format(new Date(entry.recordedAt))}</time>
                        </dd>
                      </div>)}
                    </dl>
                  </>}
                </div>
              </details>
            </div>
          </details>
          {voteTable && <Link href="/votar">{c.goVote}<ArrowRight size={17} aria-hidden/></Link>}
        </div>
      </> : <div className={styles.empty} role="status">
        {loading ? <><span className={styles.spinner}/><p>{c.loading}</p></> : <>
          <span className={styles.emptyIcon}>{CategoryIcon ? <CategoryIcon size={38} weight="duotone"/> :
            <VoteTokenIcon size={38} language={language}/>}</span>
          <h3>{title}</h3>
          {body && <p>{body}</p>}
          {!invalid && metric === "votes" && data &&
            <Link href="/votar">{c.goVote}<ArrowRight size={17} aria-hidden/></Link>
          }
          {invalid && <Link href="/armeria/clasificaciones">{c.returnLive}<ArrowRight size={17}/></Link>}
          {!!error && <button type="button" disabled={refreshing} onClick={() => setAttempt(value => value + 1)}>
            <ArrowClockwise size={16}/>{refreshing ? c.refreshing : c.refresh}
          </button>}
        </>}
      </div>}
      {data && !invalid && <footer className={styles.footer}>
        <div className={styles.updated}>
          <div>
            <span aria-live={refreshing ? "polite" : "off"}>
              {showRecorded ? c.recorded : c.updated} · <time dateTime={showRecorded ? stamp : data.fetchedAt}>
                {formatUTC(showRecorded ? stamp : data.fetchedAt)}
              </time>
            </span>
          </div>
          <button type="button" disabled={refreshing} onClick={() => setAttempt(value => value + 1)}>
            <ArrowClockwise size={17} aria-hidden/>{refreshing ? c.refreshing : c.refresh}
          </button>
        </div>
      </footer>}
    </section>
  </div>;
}
