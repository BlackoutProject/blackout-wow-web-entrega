import { december2026Podium as votePodium } from "../voting/monthly-podium";

export const rankingMetrics = ["creatures", "pvp", "votes", "playtime"] as const;
export type RankingMetric = typeof rankingMetrics[number];
export type VoterRosterSource = "live" | `${number}-${number}-${number}`;
export type RankingEntry = {
  rank: number; name: string | null; guid: string | null; classId: number | null; score: string;
  minimum?: boolean; countedFrom?: string; recordedAt?: string;
};
export type MonthlyRanking = {
  metric: RankingMetric; month: string; months: string[]; entries: RankingEntry[];
  coverage: "account_clicks" | "tracked_activity" | "counter_samples" | "new_characters" | "account_hours" | "lifetime" | "verified_counts";
  groupBy?: "account";
  characterCount?: number;
  prize?: RankingPrize | null;
  voterRoster?: VoterRosterSource;
  voteBasis?: "credits";
  voteArchivePending?: true;
  voteCoverageStart?: string;
  trackingSince: string | null; lastRecordedAt: string | null; fetchedAt: string;
  state: "ready" | "partial" | "tracking_pending" | "before_tracking";
};
export class RankingError extends Error {
  constructor(public code: string, public status = 503) { super(code); }
}
export function utcMonth(date = new Date()) { return date.toISOString().slice(0, 7); }
export type LifetimeMetric = RankingMetric;
export function hasLifetime(metric: string | null): metric is LifetimeMetric {
  return rankingMetrics.some(category => category === metric);
}
type RankingQuery = { metric: RankingMetric; month: string; scope?: undefined }
  | { metric: LifetimeMetric; month: string; scope: "total" };
export function parseRankingQuery(params: URLSearchParams, now = new Date(), defaultMetric: RankingMetric = rankingMetrics[0]): RankingQuery {
  const category = params.get("category");
  if (params.get("scope") === "total" && hasLifetime(category) && params.size === 2)
    return { metric: category, month: utcMonth(now), scope: "total" };
  for (const key of params.keys()) if (!["category", "month"].includes(key) || params.getAll(key).length !== 1) throw new RankingError("invalid_request", 400);
  const metric = params.get("category") || defaultMetric, month = params.get("month") || utcMonth(now);
  if (!rankingMetrics.includes(metric as RankingMetric) || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(month) || month > utcMonth(now))
    throw new RankingError("invalid_request", 400);
  return { metric: metric as RankingMetric, month };
}
export function monthBounds(month: string) {
  if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)) throw new RankingError("invalid_request", 400);
  const start = new Date(`${month}-01T00:00:00.000Z`);
  const end = new Date(start); end.setUTCMonth(end.getUTCMonth() + 1);
  return { start, end };
}
// Encounter logs use the Windows server's Pacific clock; vote/game tracking uses UTC.
// Intl uses the historical DST rules, including the November clock change.
export function encounterWallTime(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const get = (type: string) => parts.find(part => part.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")}`;
}
export const firstCompetition = "2026-12";
export function monthOptions(first: string | null, selected: string, now = new Date()) {
  const current = utcMonth(now), lower = [first || current, selected, firstCompetition].sort()[0];
  const months: string[] = [], date = new Date(`${current}-01T00:00:00Z`);
  while (utcMonth(date) >= lower && months.length < 1200) { months.push(utcMonth(date)); date.setUTCMonth(date.getUTCMonth() - 1); }
  return months;
}

// An explicit link to the current period follows the live board while open.
// Only remove that parameter at rollover. An older archive stays selected.
export function advanceRankingMonth(url: URL, current: string, now: Date) {
  const next = utcMonth(now);
  if (next <= current) return current;
  const months = url.searchParams.getAll("month");
  if (months.length === 1 && months[0] === current) url.searchParams.delete("month");
  return next;
}

export function rankingPath(category: RankingMetric, month: string, current: string) {
  const params = new URLSearchParams({ category });
  if (month !== current) params.set("month", month);
  return "/armeria/clasificaciones?" + params;
}
export function previousRankingMonth(month: string) {
  return utcMonth(new Date(monthBounds(month).start.getTime() - 1));
}

export function prizeCalendar(month: string) {
  const { end } = monthBounds(month);
  return { competitionMonth: month, awardMonth: utcMonth(end), awardAt: end.toISOString() };
}
type RankingPrize = ReturnType<typeof prizeCalendar> & {
  status: "open" | "unconfirmed" | "winner" | "empty";
  winner: RankingEntry | null;
};

// Automatic decisions require complete coverage. A manually ratified podium
// is separate from coverage and does not assert that a payment was made.
export function rankingPrize(data: MonthlyRanking, now: Date): RankingPrize | null {
  if (data.coverage === "lifetime" || data.month < firstCompetition) return null;
  const plan = prizeCalendar(data.month);
  const closedAt = monthBounds(data.month).end.getTime();
  if (now.getTime() < closedAt) return { ...plan, status: "open", winner: null };
  if (data.metric === "votes" && data.month === votePodium.month && data.voteBasis === "credits"
    && data.coverage === "account_clicks" && Date.parse(data.fetchedAt) >= closedAt
    && votePodium.winners.every(({guid, name, rank, score}, i) => {
      const row = data.entries[i];
      return row?.guid === guid && row.name === name && row.rank === rank && row.score === score && !row.minimum;
    })) return { ...plan, status: "winner", winner: data.entries[0] };
  const gameSource = data.metric === "playtime" ? data.coverage === "account_hours" && data.groupBy === "account"
    : data.coverage === "tracked_activity" || data.coverage === "counter_samples";
  const complete = !data.voteArchivePending && data.state === "ready" && Date.parse(data.fetchedAt) >= closedAt && !data.entries.some(e => e.minimum) &&
    (data.metric === "votes" ? data.coverage === "account_clicks" : (gameSource &&
      !!data.trackingSince && Date.parse(data.trackingSince) <= monthBounds(data.month).start.getTime() &&
      !!data.lastRecordedAt && Date.parse(data.lastRecordedAt) >= closedAt));
  if (!complete) return { ...plan, status: "unconfirmed", winner: null };
  const winner = data.entries[0] ?? null;
  return { ...plan, status: winner ? "winner" : "empty", winner };
}
export function rankedEntries(rows: Record<string, unknown>[]): RankingEntry[] {
  return rows.slice(0, 10).map((row, index) => {
    const score = String(row.score), guid = row.guid == null ? null : String(row.guid);
    if (!/^[1-9]\d{0,29}$/.test(score) || (guid !== null && !/^[1-9]\d{0,9}$/.test(guid))) throw new RankingError("invalid_data");
    return { rank: index + 1, name: typeof row.name === "string" && row.name ? row.name : null, guid,
      classId: row.class_id == null ? null : Number(row.class_id), score };
  });
}
export function playedTime(milliseconds: string, language: string) {
  const total = BigInt(milliseconds), seconds = total / BigInt(1000);
  if (!seconds && total > 0) return "< 1 s";
  const minutes = seconds / BigInt(60);
  const pad = (value: bigint) => String(value % BigInt(60)).padStart(2, "0");
  return `${(minutes / BigInt(60)).toLocaleString(language)} h ${pad(minutes)} min ${pad(seconds)} s`;
}

// A global heartbeat can predate the selected month or belong to a later one.
// Bound it to the period before exposing timestamps or claiming full coverage.
export function trackingWindow(month: string, since: string | null, latest: string | null, now: Date) {
  const { start, end } = monthBounds(month);
  if (!since || !latest) return null;
  const from = Date.parse(since), to = Date.parse(latest);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from || from >= end.getTime()
    || to < start.getTime() || from > now.getTime()) return null;
  const partial = from > start.getTime() || (now >= end && to < end.getTime());
  return {
    state: partial ? "partial" as const : "ready" as const,
    trackingSince: from < start.getTime() ? start.toISOString() : since,
    lastRecordedAt: to > end.getTime() ? end.toISOString() : latest,
  };
}

export function trackingDelayed(data: MonthlyRanking) {
  if (data.coverage !== "counter_samples" && data.coverage !== "tracked_activity") return false;
  if (data.month !== data.fetchedAt.slice(0, 7) || !data.lastRecordedAt) return false;
  return Date.parse(data.fetchedAt) - Date.parse(data.lastRecordedAt) > (data.coverage === "counter_samples" ? 660_000 : 180_000);
}
