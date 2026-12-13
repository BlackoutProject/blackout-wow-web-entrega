import type { RowDataPacket } from "mysql2/promise";
import type { ReadConnection } from "../armory/database";
import { encounterWallTime, monthBounds, monthOptions, rankedEntries, RankingError, trackingWindow, type MonthlyRanking } from "./protocol";

import { worldBossEntries } from "./boss-catalog";
export { worldBossEntries } from "./boss-catalog";
const placeholders = worldBossEntries.map(() => "?").join(",");

// Group each character's kills by template before selecting the top ten. The
// breakdown and score come from the same statement, even during a live event.
async function readScores(db: ReadConnection, source: string, params: (number | string)[]) {
  const [rows] = await db.execute<RowDataPacket[]>(`SELECT CAST(c.guid AS CHAR) AS guid,c.name,c.class_id,
    CAST(SUM(b.kills) AS CHAR) AS score, JSON_OBJECTAGG(CAST(b.npc_entry AS CHAR),CAST(b.kills AS CHAR)) AS by_boss
    FROM (${source}) b JOIN characters_public c ON c.source='new' AND c.guid=b.guid
    GROUP BY c.guid,c.name,c.class_id ORDER BY SUM(b.kills) DESC,c.guid ASC LIMIT 10`, params);
  return rankedEntries(rows).map((player, index) => {
    const raw = rows[index].by_boss;
    const counts = typeof raw === "string" ? JSON.parse(raw) : raw;
    const bossKills = worldBossEntries.flatMap(entry => {
      const kills = counts?.[entry];
      if (kills === undefined) return [];
      if (typeof kills !== "string" || !/^[1-9]\d{0,29}$/.test(kills)) throw new RankingError("invalid_data");
      return [{ entry, kills }];
    });
    if (bossKills.reduce((sum, boss) => sum + BigInt(boss.kills), BigInt(0)) !== BigInt(player.score))
      throw new RankingError("invalid_data");
    return { ...player, bossKills };
  });
}

export async function readWorldBosses(month: string, db: ReadConnection, now: Date): Promise<MonthlyRanking> {
  const { start, end } = monthBounds(month);
  // Keep the archive browsable for all months the realm has logged. Ordinary
  // encounters establish the calendar only. They never enter either score.
  const [[sources]] = await db.execute<RowDataPacket[]>(`SELECT
    (SELECT DATE_FORMAT(MIN(occurred_local),'%Y-%m') FROM ranking_encounters_public) AS first_month,
    (SELECT DATE_FORMAT(started_at,'%Y-%m-%dT%H:%i:%sZ') FROM ranking_status_public LIMIT 1) AS since,
    (SELECT DATE_FORMAT(last_seen_at,'%Y-%m-%dT%H:%i:%sZ') FROM ranking_status_public LIMIT 1) AS latest,
    EXISTS(SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA='blackout_armory'
      AND TABLE_NAME='ranking_world_boss_public') AS installed,
    EXISTS(SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA='blackout_armory'
      AND TABLE_NAME='ranking_world_boss_status_public') AS dedicated`);
  // The standalone event collector coexists with creature/time samples.
  // Neither those samples nor the general activity heartbeat prove WB coverage.
  let status = sources;
  if (Number(sources.installed) && Number(sources.dedicated)) {
    const [[heartbeat]] = await db.execute<RowDataPacket[]>(`SELECT
      DATE_FORMAT(started_at,'%Y-%m-%dT%H:%i:%sZ') AS since,
      DATE_FORMAT(last_seen_at,'%Y-%m-%dT%H:%i:%sZ') AS latest
      FROM ranking_world_boss_status_public LIMIT 1`);
    status = { ...sources, since: heartbeat?.since ?? null, latest: heartbeat?.latest ?? null };
  }
  const first = status.first_month ? String(status.first_month) : null;
  const since = Number(status.installed) && status.since ? String(status.since) : null;
  const months = monthOptions([first, since?.slice(0, 7)].filter((v): v is string => !!v).sort()[0] ?? null, month, now);
  const base = { metric: "bosses" as const, month, months, fetchedAt: now.toISOString() };

  // Only one source per month. A kill can also appear in log_encounter.
  const period = trackingWindow(month, since, status.latest ? String(status.latest) : null, now);
  if (Number(status.installed)) {
    const entries = await readScores(db, `SELECT w.guid,w.npc_entry,SUM(w.kills) AS kills
      FROM ranking_world_boss_public w WHERE w.month_start=? AND w.npc_entry IN (${placeholders})
      GROUP BY w.guid,w.npc_entry HAVING SUM(w.kills)>0`, [month + "-01", ...worldBossEntries]);
    if (period && entries.length) return { ...base, coverage: "tracked_activity", entries, ...period };
    // Historical kill rows can survive a restart or a missing heartbeat.
    // They prove individual kills, never full coverage for a prize.
    if (entries.length) return { ...base, coverage: "tracked_activity", entries, state: "partial",
      trackingSince: null, lastRecordedAt: null };
  }

  // This view already deduplicates players and accepts creature credits only.
  // The log has second precision. Include the current second, never a later one.
  const until = new Date(Math.min(end.getTime(), (Math.floor(now.getTime() / 1000) + 1) * 1000));
  const entries = await readScores(db, `SELECT e.guid,e.creditEntry AS npc_entry,COUNT(*) AS kills
    FROM ranking_encounters_public e
    WHERE e.occurred_local >= ? AND e.occurred_local < ? AND e.creditEntry IN (${placeholders})
    GROUP BY e.guid,e.creditEntry`, [encounterWallTime(start), encounterWallTime(until), ...worldBossEntries]);
  // A heartbeat or an empty new table must never hide older, dated kills.
  if (period && !entries.length) return { ...base, coverage: "tracked_activity", entries, ...period };
  return { ...base, coverage: "recorded_encounters", entries,
    state: entries.length ? "partial" : since && Date.parse(since) >= end.getTime() ? "before_tracking" : "tracking_pending",
    trackingSince: null, lastRecordedAt: null };
}
