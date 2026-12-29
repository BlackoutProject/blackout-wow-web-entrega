import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { withArmoryDatabase, type ReadConnection } from "../armory/database";
import archive from "../../data/rankings/2026-12-new.json";
import { monthBounds, monthOptions, rankedEntries, trackingWindow, RankingError, type MonthlyRanking, type RankingMetric } from "./protocol";
import { validNewCharacterScores } from "./archive";
import { readEligibility } from "./eligibility";
import { readAccountHours } from "./account-hours";
import { verifiedKills } from "./verified-kills";

type Row = RowDataPacket & Record<string, unknown>;
const columns = { pvp: "pvp_kills", creatures: "creature_kills" } as const;
type Activity = keyof typeof columns;

// This one-off export predates the collector. Only characters created that month
// have known starting values. Never add a partial top ten to a live leaderboard.
async function recovered(metric: Activity, month: string, db: ReadConnection, now: Date, eligible?: (guid: number) => boolean): Promise<MonthlyRanking | null> {
  if (!validNewCharacterScores(archive, metric, month, now)) return null;
  const scores = archive[metric];
  const [characters] = await db.execute<Row[]>(`SELECT guid,name,class_id FROM characters_public
    WHERE source='new' AND guid IN (${scores.map(() => "?").join(",")})`, scores.map(([guid]) => guid));
  const names: Record<string, string> = archive.names;
  const rows = scores.flatMap(([guid, score]) => {
    if (eligible && !eligible(guid)) return [];
    const character = characters.find(c => Number(c.guid) === guid && c.name === names[guid]);
    return character ? [{ ...character, score }] : [];
  });
  if (!rows.length) return null;
  return { metric, month, months: monthOptions(month, month, now), entries: rankedEntries(rows),
    state: "partial", coverage: "new_characters", characterCount: archive.characters,
    trackingSince: null, lastRecordedAt: archive.recordedAt, fetchedAt: now.toISOString() };
}

// The web account only reads public views. No raw encounter log, IP, email or login name is returned.
export async function readMonthlyRanking(metric: RankingMetric, month: string, db?: ReadConnection, now = new Date()): Promise<MonthlyRanking> {
  if (!db) return withArmoryDatabase(connection => readMonthlyRanking(metric, month, connection, now));
  monthBounds(month);
  if (metric === "playtime") return readAccountHours(db, month, now);
  const allowed = await readEligibility(db);
  let rows: Row[] = [], first: string | null = null, trackingSince: string | null = null, lastRecordedAt: string | null = null;
  let state: MonthlyRanking["state"] = "ready";
  let coverage: MonthlyRanking["coverage"] = "tracked_activity";
  if (metric === "votes") {
    if (!allowed) throw new RankingError("not_ready");
    coverage = "account_clicks";
    const { clause, params } = allowed.sql("v.account_sort");
    const [[range]] = await db.execute<Row[]>(`SELECT DATE_FORMAT(MIN(month_start),'%Y-%m') AS first_month
      FROM ranking_votes_public v WHERE v.account_sort IS NOT NULL AND v.guid>0 AND TRIM(v.name)<>''${clause}`,params);
    first = range.first_month == null ? null : String(range.first_month);
    // Order by the numeric column, not the string alias used for JSON.
    [rows] = await db.execute<Row[]>(`SELECT CAST(guid AS CHAR) AS guid,name,class_id,CAST(v.score AS CHAR) AS score
      FROM ranking_votes_public v WHERE month_start=? AND v.account_sort IS NOT NULL AND v.guid>0 AND TRIM(v.name)<>''${clause}
      ORDER BY v.score DESC,v.account_sort ASC LIMIT 10`, [`${month}-01`,...params]);
  } else {
    const [status] = await db.execute<Row[]>(`SELECT DATE_FORMAT(started_at,'%Y-%m-%dT%H:%i:%sZ') AS started_at,
      DATE_FORMAT(last_seen_at,'%Y-%m-%dT%H:%i:%sZ') AS last_seen_at FROM ranking_status_public LIMIT 1`);
    trackingSince = status[0]?.started_at ? String(status[0].started_at) : null;
    lastRecordedAt = status[0]?.last_seen_at ? String(status[0].last_seen_at) : null;
    first = trackingSince?.slice(0, 7) ?? null;
    // The game module takes precedence. The optional MySQL collector exposes only
    // monthly differences, with no grants on character or account tables.
    let periodWindow = trackingWindow(month, trackingSince, lastRecordedAt, now);
    if (!periodWindow) {
      const [available] = await db.execute<Row[]>(`SELECT EXISTS(SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA='blackout_armory' AND TABLE_NAME='ranking_samples_public' AND COLUMN_NAME='incomplete') AS has_flag
        FROM information_schema.TABLES
        WHERE TABLE_SCHEMA='blackout_armory' AND TABLE_NAME='ranking_samples_public' LIMIT 1`);
      if (available.length) {
        const hasFlag = Number(available[0].has_flag) === 1;
        const date = month + "-01";
        const [[period]] = await db.execute<Row[]>(`SELECT DATE_FORMAT(MIN(month_start),'%Y-%m') AS first_month,
          DATE_FORMAT(MIN(IF(month_start=?,first_seen,NULL)),'%Y-%m-%dT%H:%i:%sZ') AS since,
          DATE_FORMAT(MAX(IF(month_start=?,last_seen,NULL)),'%Y-%m-%dT%H:%i:%sZ') AS latest,
          ${hasFlag ? "MAX(IF(month_start=?,incomplete,0))" : "0"} AS incomplete
          FROM ranking_samples_public`, hasFlag ? [date,date,date] : [date,date]);
        if (period.first_month && (!first || String(period.first_month) < first)) first = String(period.first_month);
        periodWindow = trackingWindow(month, period.since, period.latest, now);
        if (periodWindow && Number(period.incomplete)) periodWindow.state = "partial";
        if (periodWindow) coverage = "counter_samples";
      }
    }
    if (!periodWindow || !allowed) {
      // Only pre-filtered, dated game results can be shown without a live roster.
      if (!allowed) throw new RankingError("not_ready");
      const counts = await verifiedKills(metric, month, db, now, allowed);
      if (counts) return counts;
      const snapshot = await recovered(metric, month, db, now, allowed.player);
      if (snapshot) return snapshot;
      state = first && month < first ? "before_tracking" : "tracking_pending";
      trackingSince = lastRecordedAt = null;
    } else {
      ({ state, trackingSince, lastRecordedAt } = periodWindow);
      // Column names come exclusively from the closed map above, never from URL text.
      const score = columns[metric];
      const { clause, params } = allowed.sql("c.guid");
      const source = coverage === "counter_samples" ? "ranking_samples_public" : "ranking_activity_public";
      [rows] = await db.execute<Row[]>(`SELECT CAST(c.guid AS CHAR) AS guid,c.name,c.class_id,CAST(SUM(a.${score}) AS CHAR) AS score
        FROM ${source} a JOIN characters_public c ON c.source='new' AND c.guid=a.guid
        WHERE a.month_start=?${clause} GROUP BY c.guid,c.name,c.class_id HAVING SUM(a.${score})>0
        ORDER BY SUM(a.${score}) DESC,c.guid ASC LIMIT 10`, [`${month}-01`,...params]);
    }
  }
  return { metric, month, months: monthOptions(first, month, now), entries: rankedEntries(rows),
    coverage,
    trackingSince, lastRecordedAt, state, fetchedAt: now.toISOString() };
}
