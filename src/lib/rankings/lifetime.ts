import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { withArmoryDatabase, type ReadConnection } from "../armory/database";
import { readEligibility } from "./eligibility";
import creatures from "../../data/rankings/creatures-total.json";
import { readAccountHours } from "./account-hours";
import pvp from "../../data/rankings/pvp-total.json";
import { monthOptions, rankedEntries, RankingError, utcMonth, type LifetimeMetric, type MonthlyRanking } from "./protocol";

// This board has no scoring period. It must never feed the monthly prize.
export function readLifetimePlaytime(db?: ReadConnection, now = new Date()) {
  return readLifetime("playtime", db, now);
}

export async function readLifetime(metric: LifetimeMetric, db?: ReadConnection, now = new Date()): Promise<MonthlyRanking> {
  if (!db) return withArmoryDatabase(connection => readLifetime(metric, connection, now));
  if (metric === "playtime") return readAccountHours(db, "total", now);
  const month = utcMonth(now);
  const base = { metric, month, months: monthOptions(null, month, now), coverage: "lifetime" as const,
    trackingSince: null, fetchedAt: now.toISOString(), state: "ready" as const };
  const allowed = await readEligibility(db);
  if (metric === "votes") {
    if (!allowed) throw new RankingError("not_ready");
    const { clause, params } = allowed.sql("v.account_sort");
    const [rows] = await db.execute<RowDataPacket[]>(`SELECT MIN(v.guid) guid,MIN(v.name) name,MIN(v.class_id) class_id,
      SUM(v.score) AS score FROM ranking_votes_public v
      WHERE v.month_start<=? AND v.account_sort IS NOT NULL AND v.guid>0 AND TRIM(v.name)<>''${clause}
      GROUP BY v.account_sort HAVING SUM(v.score)>0 ORDER BY SUM(v.score) DESC,v.account_sort ASC LIMIT 10`,
      [month + "-01", ...params]);
    return { ...base, groupBy: "account", entries: rankedEntries(rows), lastRecordedAt: base.fetchedAt };
  }
  const [available] = await db.execute<RowDataPacket[]>(`SELECT 1 FROM information_schema.TABLES
    WHERE TABLE_SCHEMA='blackout_armory' AND TABLE_NAME='ranking_records_public' LIMIT 1`);
  if (available.length && allowed) {
    const { clause, params } = allowed.sql("c.guid");
    const [rows] = await db.execute<RowDataPacket[]>(`SELECT r.guid,c.name,c.class_id,r.score
      FROM ranking_records_public r JOIN characters_public c ON c.source='new' AND c.guid=r.guid
      WHERE r.metric=? AND r.score>0${clause} ORDER BY r.score DESC,r.guid ASC LIMIT 10`, [metric,...params]);
    if (new Set(rows.map(r => String(r.guid))).size !== rows.length) throw new RankingError("invalid_data");
    return { ...base, entries: rankedEntries(rows), lastRecordedAt: base.fetchedAt };
  }
  const saved = { pvp, creatures }[metric];
  if (!saved.recordedAt.endsWith("Z") || !(Date.parse(saved.recordedAt) <= now.getTime())) throw new RankingError("not_ready");
  const ids = saved.leaders.map(row => row.guid);
  if (!ids.length || ids.length > 10 || new Set(ids).size !== ids.length) throw new RankingError("invalid_data");
  const [characters] = await db.execute<RowDataPacket[]>(`SELECT guid,name,class_id FROM characters_public
    WHERE source='new' AND guid IN (${ids.map(() => "?").join(",")})`, ids);
  const rows = saved.leaders.flatMap(leader => {
    // The audited export already excludes staff. Recheck promotions when connected.
    if (allowed && !allowed.player(leader.guid)) return [];
    const character = characters.find(row => Number(row.guid) === leader.guid && row.name === leader.name);
    const score = leader.kills;
    if (!Number.isSafeInteger(score) || score <= 0) throw new RankingError("invalid_data");
    return character ? [{ ...character, score }] : [];
  });
  if (!rows.length) throw new RankingError("not_ready");
  return { ...base, entries: rankedEntries(rows), lastRecordedAt: saved.recordedAt,
    characterCount: saved.characters, state: rows.length < ids.length ? "partial" : "ready" };
}
