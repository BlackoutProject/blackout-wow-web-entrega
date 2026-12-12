import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { withArmoryDatabase, type ReadConnection } from "../armory/database";
import snapshot from "../../data/rankings/playtime-total.json";
import { monthOptions, rankedEntries, RankingError, utcMonth, type MonthlyRanking } from "./protocol";

// This board has no scoring period. It must never feed the monthly prize.
export async function readLifetimePlaytime(db?: ReadConnection, now = new Date()): Promise<MonthlyRanking> {
  if (!db) return withArmoryDatabase(connection => readLifetimePlaytime(connection, now));
  const month = utcMonth(now);
  const base = { metric: "playtime" as const, month, months: monthOptions(null, month, now), coverage: "lifetime" as const,
    trackingSince: null, fetchedAt: now.toISOString(), state: "ready" as const };
  const [available] = await db.execute<RowDataPacket[]>(`SELECT 1 FROM information_schema.TABLES
    WHERE TABLE_SCHEMA='blackout_armory' AND TABLE_NAME='ranking_lifetime_public' LIMIT 1`);
  if (available.length) {
    const [rows] = await db.execute<RowDataPacket[]>(`SELECT guid,name,class_id,played_seconds * 1000 AS score
      FROM ranking_lifetime_public WHERE played_seconds>0 ORDER BY played_seconds DESC,guid ASC LIMIT 10`);
    return { ...base, entries: rankedEntries(rows), lastRecordedAt: base.fetchedAt };
  }
  if (!(Date.parse(snapshot.recordedAt) <= now.getTime())) throw new RankingError("not_ready");
  const ids = snapshot.leaders.map(row => row.guid);
  if (ids.length > 10 || new Set(ids).size !== ids.length) throw new RankingError("invalid_data");
  const [characters] = await db.execute<RowDataPacket[]>(`SELECT guid,name,class_id FROM characters_public
    WHERE source='new' AND guid IN (${ids.map(() => "?").join(",")})`, ids);
  const rows = snapshot.leaders.flatMap(({guid, name, seconds}) => {
    const character = characters.find(row => Number(row.guid) === guid && row.name === name);
    return character ? [{ ...character, score: seconds * 1000 }] : [];
  });
  if (!rows.length) throw new RankingError("not_ready");
  return { ...base, entries: rankedEntries(rows), lastRecordedAt: snapshot.recordedAt,
    characterCount: snapshot.characters, state: rows.length < ids.length ? "partial" : "ready" };
}
