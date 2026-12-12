import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { withArmoryDatabase, type ReadConnection } from "../armory/database";
import { encounterWallTime, monthBounds, monthOptions, rankedEntries, type MonthlyRanking, type RankingMetric } from "./protocol";

type Row = RowDataPacket & Record<string, unknown>;
const columns = { pvp: "pvp_kills", creatures: "creature_kills", playtime: "played_ms" } as const;

// The web account only reads public views. No raw encounter log, IP, email or login name is returned.
export async function readMonthlyRanking(metric: RankingMetric, month: string, db?: ReadConnection, now = new Date()): Promise<MonthlyRanking> {
  if (!db) return withArmoryDatabase(connection => readMonthlyRanking(metric, month, connection, now));
  const { start, end } = monthBounds(month);
  let rows: Row[] = [], first: string | null = null, trackingSince: string | null = null, lastRecordedAt: string | null = null;
  let state: MonthlyRanking["state"] = "ready";
  if (metric === "bosses") {
    const [[range]] = await db.execute<Row[]>("SELECT DATE_FORMAT(MIN(occurred_local),'%Y-%m') AS first_month FROM ranking_encounters_public");
    first = range.first_month == null ? null : String(range.first_month);
    [rows] = await db.execute<Row[]>(`SELECT CAST(c.guid AS CHAR) AS guid,c.name,c.class_id,CAST(COUNT(*) AS CHAR) AS score
      FROM ranking_encounters_public e JOIN characters_public c ON c.source='new' AND c.guid=e.guid
      WHERE e.occurred_local >= ? AND e.occurred_local < ?
      GROUP BY c.guid,c.name,c.class_id ORDER BY COUNT(*) DESC,c.guid ASC LIMIT 10`, [encounterWallTime(start), encounterWallTime(end)]);
  } else if (metric === "votes") {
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
    state = !trackingSince ? "tracking_pending" : end <= new Date(trackingSince) ? "before_tracking" : "ready";
    if (state === "ready") {
      // Column names come exclusively from the closed map above, never from URL text.
      const score = columns[metric];
      [rows] = await db.execute<Row[]>(`SELECT CAST(c.guid AS CHAR) AS guid,c.name,c.class_id,CAST(SUM(a.${score}) AS CHAR) AS score
        FROM ranking_activity_public a JOIN characters_public c ON c.source='new' AND c.guid=a.guid
        WHERE a.month_start=? GROUP BY c.guid,c.name,c.class_id HAVING SUM(a.${score})>0
        ORDER BY SUM(a.${score}) DESC,c.guid ASC LIMIT 10`, [`${month}-01`]);
    }
  }
  // Query boundaries are UTC for all categories. Encounter bounds alone are translated to the source clock.
  return { metric, month, months: monthOptions(first, month, now), entries: rankedEntries(rows),
    coverage: metric === "bosses" ? "recorded_encounters" : metric === "votes" ? "account_clicks" : "tracked_activity",
    trackingSince, lastRecordedAt, state, fetchedAt: now.toISOString() };
}
