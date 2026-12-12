import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { withArmoryDatabase, type ReadConnection } from "../armory/database";
import archive from "../../data/rankings/2026-12-new.json";
import { encounterWallTime, monthBounds, monthOptions, rankedEntries, type MonthlyRanking, type RankingMetric } from "./protocol";

type Row = RowDataPacket & Record<string, unknown>;
const columns = { pvp: "pvp_kills", creatures: "creature_kills", playtime: "played_ms" } as const;
type Activity = keyof typeof columns;

// This one-off export predates the collector. Only characters created that month
// have known starting values. Never add a partial top ten to a live leaderboard.
async function recovered(metric: Activity, month: string, db: ReadConnection, now: Date): Promise<MonthlyRanking | null> {
  if (month !== archive.month || now.getTime() < Date.parse(archive.recordedAt)) return null;
  const scores = archive[metric];
  const [characters] = await db.execute<Row[]>(`SELECT guid,name,class_id FROM characters_public
    WHERE source='new' AND guid IN (${scores.map(() => "?").join(",")})`, scores.map(([guid]) => guid));
  const names: Record<string, string> = archive.names;
  const rows = scores.flatMap(([guid, score]) => {
    const character = characters.find(c => Number(c.guid) === guid && c.name === names[guid]);
    return character ? [{ ...character, score: metric === "playtime" ? score * 1000 : score }] : [];
  });
  if (!rows.length) return null;
  return { metric, month, months: monthOptions(month, month, now), entries: rankedEntries(rows),
    state: "partial", coverage: "new_characters", characterCount: archive.characters,
    trackingSince: null, lastRecordedAt: archive.recordedAt, fetchedAt: now.toISOString() };
}

// The web account only reads public views. No raw encounter log, IP, email or login name is returned.
export async function readMonthlyRanking(metric: RankingMetric, month: string, db?: ReadConnection, now = new Date()): Promise<MonthlyRanking> {
  if (!db) return withArmoryDatabase(connection => readMonthlyRanking(metric, month, connection, now));
  const { start, end } = monthBounds(month);
  let rows: Row[] = [], first: string | null = null, trackingSince: string | null = null, lastRecordedAt: string | null = null;
  let state: MonthlyRanking["state"] = "ready";
  let coverage: MonthlyRanking["coverage"] = "tracked_activity";
  if (metric === "bosses") {
    coverage = "recorded_encounters";
    const [[range]] = await db.execute<Row[]>("SELECT DATE_FORMAT(MIN(occurred_local),'%Y-%m') AS first_month FROM ranking_encounters_public");
    first = range.first_month == null ? null : String(range.first_month);
    [rows] = await db.execute<Row[]>(`SELECT CAST(c.guid AS CHAR) AS guid,c.name,c.class_id,CAST(COUNT(*) AS CHAR) AS score
      FROM ranking_encounters_public e JOIN characters_public c ON c.source='new' AND c.guid=e.guid
      WHERE e.occurred_local >= ? AND e.occurred_local < ?
      GROUP BY c.guid,c.name,c.class_id ORDER BY COUNT(*) DESC,c.guid ASC LIMIT 10`, [encounterWallTime(start), encounterWallTime(end)]);
  } else if (metric === "votes") {
    coverage = "account_clicks";
    const [[range]] = await db.execute<Row[]>("SELECT DATE_FORMAT(MIN(month_start),'%Y-%m') AS first_month FROM ranking_votes_public");
    first = range.first_month == null ? null : String(range.first_month);
    [rows] = await db.execute<Row[]>(`SELECT CAST(guid AS CHAR) AS guid,name,class_id,CAST(score AS CHAR) AS score
      FROM ranking_votes_public WHERE month_start=? ORDER BY score DESC,account_sort ASC LIMIT 10`, [`${month}-01`]);
  } else {
    const [status] = await db.execute<Row[]>(`SELECT DATE_FORMAT(started_at,'%Y-%m-%dT%H:%i:%sZ') AS started_at,
      DATE_FORMAT(last_seen_at,'%Y-%m-%dT%H:%i:%sZ') AS last_seen_at FROM ranking_status_public LIMIT 1`);
    trackingSince = status[0]?.started_at ? String(status[0].started_at) : null;
    lastRecordedAt = status[0]?.last_seen_at ? String(status[0].last_seen_at) : null;
    first = trackingSince?.slice(0, 7) ?? null;
    // The game module takes precedence. The optional MySQL collector exposes only
    // monthly differences, with no grants on character or account tables.
    if (!trackingSince) {
      const [available] = await db.execute<Row[]>(`SELECT 1 FROM information_schema.TABLES
        WHERE TABLE_SCHEMA='blackout_armory' AND TABLE_NAME='ranking_samples_public' LIMIT 1`);
      if (available.length) {
        const [[period]] = await db.execute<Row[]>(`SELECT DATE_FORMAT(MIN(month_start),'%Y-%m') AS first_month,
          DATE_FORMAT(MIN(IF(month_start=?,first_seen,NULL)),'%Y-%m-%dT%H:%i:%sZ') AS since,
          DATE_FORMAT(MAX(IF(month_start=?,last_seen,NULL)),'%Y-%m-%dT%H:%i:%sZ') AS latest
          FROM ranking_samples_public`, [`${month}-01`, `${month}-01`]);
        first = period.first_month ? String(period.first_month) : null;
        if (period.since && period.latest) {
          coverage = "counter_samples";
          trackingSince = String(period.since);
          lastRecordedAt = String(period.latest);
        }
      }
    }
    state = first && month < first ? "before_tracking" : !trackingSince ? "tracking_pending" : "ready";
    if (state !== "ready") {
      const snapshot = await recovered(metric, month, db, now);
      if (snapshot) return snapshot;
    }
    if (state === "ready") {
      // Column names come exclusively from the closed map above, never from URL text.
      const score = columns[metric];
      const source = coverage === "counter_samples" ? "ranking_samples_public" : "ranking_activity_public";
      [rows] = await db.execute<Row[]>(`SELECT CAST(c.guid AS CHAR) AS guid,c.name,c.class_id,CAST(SUM(a.${score}) AS CHAR) AS score
        FROM ${source} a JOIN characters_public c ON c.source='new' AND c.guid=a.guid
        WHERE a.month_start=? GROUP BY c.guid,c.name,c.class_id HAVING SUM(a.${score})>0
        ORDER BY SUM(a.${score}) DESC,c.guid ASC LIMIT 10`, [`${month}-01`]);
    }
  }
  // Query boundaries are UTC for all categories. Encounter bounds alone are translated to the source clock.
  return { metric, month, months: monthOptions(first, month, now), entries: rankedEntries(rows),
    coverage,
    trackingSince, lastRecordedAt, state, fetchedAt: now.toISOString() };
}
