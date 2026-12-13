import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { withArmoryDatabase, type ReadConnection } from "../armory/database";
import snapshot from "../../data/rankings/playtime-total.json";
import pvp from "../../data/rankings/pvp-total.json";
import { monthOptions, rankedEntries, RankingError, utcMonth, type MonthlyRanking } from "./protocol";

// This board has no scoring period. It must never feed the monthly prize.
export function readLifetimePlaytime(db?: ReadConnection, now = new Date()) {
  return readLifetime("playtime", db, now);
}

export async function readLifetime(metric: "playtime" | "pvp", db?: ReadConnection, now = new Date()): Promise<MonthlyRanking> {
  if (!db) return withArmoryDatabase(connection => readLifetime(metric, connection, now));
  const month = utcMonth(now);
  const base = { metric, month, months: monthOptions(null, month, now), coverage: "lifetime" as const,
    trackingSince: null, fetchedAt: now.toISOString(), state: "ready" as const };
  const isPvp = metric === "pvp";
  const [available] = await db.execute<RowDataPacket[]>(`SELECT 1 FROM information_schema.TABLES
    WHERE TABLE_SCHEMA='blackout_armory' AND TABLE_NAME=? LIMIT 1`,
    [isPvp ? "ranking_pvp_lifetime_public" : "ranking_lifetime_public"]);
  if (available.length) {
    const [rows] = await db.execute<RowDataPacket[]>(isPvp
      ? `SELECT guid,name,class_id,honor_kills AS score FROM ranking_pvp_lifetime_public
         WHERE honor_kills>0 ORDER BY honor_kills DESC,guid ASC LIMIT 10`
      : `SELECT guid,name,class_id,played_seconds * 1000 AS score
         FROM ranking_lifetime_public WHERE played_seconds>0 ORDER BY played_seconds DESC,guid ASC LIMIT 10`);
    return { ...base, entries: rankedEntries(rows), lastRecordedAt: base.fetchedAt };
  }
  const saved = isPvp ? pvp : snapshot;
  if (!(Date.parse(saved.recordedAt) <= now.getTime())) throw new RankingError("not_ready");
  const ids = saved.leaders.map(row => row.guid);
  if (!ids.length || ids.length > 10 || new Set(ids).size !== ids.length) throw new RankingError("invalid_data");
  const [characters] = await db.execute<RowDataPacket[]>(`SELECT guid,name,class_id FROM characters_public
    WHERE source='new' AND guid IN (${ids.map(() => "?").join(",")})`, ids);
  const rows = saved.leaders.flatMap(leader => {
    const character = characters.find(row => Number(row.guid) === leader.guid && row.name === leader.name);
    const score = "kills" in leader ? leader.kills : leader.seconds * 1000;
    return character ? [{ ...character, score }] : [];
  });
  if (!rows.length) throw new RankingError("not_ready");
  return { ...base, entries: rankedEntries(rows), lastRecordedAt: saved.recordedAt,
    characterCount: saved.characters, state: rows.length < ids.length ? "partial" : "ready" };
}
