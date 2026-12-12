import type { RowDataPacket } from "mysql2/promise";
import type { ReadConnection } from "../armory/database";
import { encounterWallTime, monthBounds, monthOptions, rankedEntries, trackingWindow, type MonthlyRanking } from "./protocol";

// Blackout creature_template.entry IDs. Gaps in the custom ranges are intentional.
export const worldBossEntries = [
  50800, 50801, 50802, 50803, 50804, 50805,
  50806, 50807, 50821, 50969, 2000000, 2000003,
  2000004, 2000005, 2000006, 2000007, 2000008, 2000009,
  2000010, 2000011, 2000012, 2000013, 2000014, 2000015,
  2000016, 2000017, 2000018, 2000019, 2000020, 2000021,
  2000022, 2000023, 2000024, 2000025, 2000026, 2000027,
  2000104, 2000105, 2000106, 2000107, 2000108, 2000109,
  2000110, 2000111, 2000112, 2000113,
] as const;
const placeholders = worldBossEntries.map(() => "?").join(",");

// Separate evidence from the Dec 12 audit. A rewarded (character, quest) pair
// and active objective credit can overlap. Neither is an individual kill event.
const decemberQuests = { characters: 17, rewardedQuests: 48, activeObjectives: 50 };

export async function readWorldBosses(month: string, db: ReadConnection, now: Date): Promise<MonthlyRanking> {
  const { start, end } = monthBounds(month);
  // Keep the archive browsable for all months the realm has logged. Ordinary
  // encounters establish the calendar only. They never enter either score.
  const [[status]] = await db.execute<RowDataPacket[]>(`SELECT
    (SELECT DATE_FORMAT(MIN(occurred_local),'%Y-%m') FROM ranking_encounters_public) AS first_month,
    (SELECT DATE_FORMAT(started_at,'%Y-%m-%dT%H:%i:%sZ') FROM ranking_status_public LIMIT 1) AS since,
    (SELECT DATE_FORMAT(last_seen_at,'%Y-%m-%dT%H:%i:%sZ') FROM ranking_status_public LIMIT 1) AS latest,
    EXISTS(SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA='blackout_armory'
      AND TABLE_NAME='ranking_world_boss_public') AS installed`);
  const first = status.first_month ? String(status.first_month) : null;
  const since = Number(status.installed) && status.since ? String(status.since) : null;
  const months = monthOptions([first, since?.slice(0, 7)].filter((v): v is string => !!v).sort()[0] ?? null, month, now);
  const base = { metric: "bosses" as const, month, months, fetchedAt: now.toISOString() };

  // Only one source per month. A kill can also appear in log_encounter.
  const period = trackingWindow(month, since, status.latest ? String(status.latest) : null, now);
  if (period) {
    const [rows] = await db.execute<RowDataPacket[]>(`SELECT CAST(c.guid AS CHAR) AS guid,c.name,c.class_id,CAST(SUM(w.kills) AS CHAR) AS score
      FROM ranking_world_boss_public w JOIN characters_public c ON c.source='new' AND c.guid=w.guid
      WHERE w.month_start=? AND w.npc_entry IN (${placeholders})
      GROUP BY c.guid,c.name,c.class_id HAVING SUM(w.kills)>0
      ORDER BY SUM(w.kills) DESC,c.guid ASC LIMIT 10`, [month + "-01", ...worldBossEntries]);
    return { ...base, coverage: "tracked_activity", entries: rankedEntries(rows), ...period };
  }

  // This view already deduplicates players and accepts creature credits only.
  // The log has second precision. Include the current second, never a later one.
  const until = new Date(Math.min(end.getTime(), (Math.floor(now.getTime() / 1000) + 1) * 1000));
  const [rows] = await db.execute<RowDataPacket[]>(`SELECT CAST(c.guid AS CHAR) AS guid,c.name,c.class_id,CAST(COUNT(*) AS CHAR) AS score
    FROM ranking_encounters_public e JOIN characters_public c ON c.source='new' AND c.guid=e.guid
    WHERE e.occurred_local >= ? AND e.occurred_local < ? AND e.creditEntry IN (${placeholders})
    GROUP BY c.guid,c.name,c.class_id ORDER BY COUNT(*) DESC,c.guid ASC LIMIT 10`,
    [encounterWallTime(start), encounterWallTime(until), ...worldBossEntries]);
  return { ...base, coverage: "recorded_encounters", entries: rankedEntries(rows),
    ...(!rows.length && month === "2026-12" && now.getTime() >= Date.parse("2026-12-12T21:10:03Z")
      ? { questActivity: decemberQuests } : {}),
    state: rows.length ? "partial" : since && Date.parse(since) >= end.getTime() ? "before_tracking" : "tracking_pending",
    trackingSince: null, lastRecordedAt: null };
}
