import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import type { ReadConnection } from "../armory/database";
import december from "../../data/rankings/2026-12-playtime.json";
import lifetime from "../../data/rankings/playtime-total.json";
import { readEligibility } from "./eligibility";
import { monthOptions, rankedEntries, RankingError, trackingWindow, utcMonth, type MonthlyRanking } from "./protocol";

// Only aggregate rows may enter either board. Never sum a list limited by character.
// The representative is the lowest active Blackout GUID, as in ranking_votes_public.
export async function readAccountHours(db: ReadConnection, period: string, now: Date): Promise<MonthlyRanking> {
  const total = period === "total";
  const month = total ? utcMonth(now) : period;
  const base: MonthlyRanking = {
    metric: "playtime", groupBy: "account", month, months: monthOptions(december.month, month, now),
    coverage: total ? "lifetime" : "account_hours", fetchedAt: now.toISOString(),
    trackingSince: null, lastRecordedAt: null, entries: [],
    state: month < december.month ? "before_tracking" : "tracking_pending",
  };
  const allowed = await readEligibility(db);
  if (!allowed) throw new RankingError("not_ready");
  const [available] = await db.execute<RowDataPacket[]>(`SELECT 1 FROM information_schema.TABLES
    WHERE TABLE_SCHEMA='blackout_armory' AND TABLE_NAME='ranking_account_hours_public' LIMIT 1`);
  if (available.length) {
    const { clause, params } = allowed.sql("c.guid");
    const [rows] = await db.execute<RowDataPacket[]>(`SELECT h.guid,c.name,c.class_id,h.played_ms AS score,
      DATE_FORMAT(h.first_seen,'%Y-%m-%dT%H:%i:%sZ') AS since,
      DATE_FORMAT(h.last_seen,'%Y-%m-%dT%H:%i:%sZ') AS latest,h.incomplete
      FROM ranking_account_hours_public h JOIN characters_public c ON c.source='new' AND c.guid=h.guid
      WHERE h.period_key=?${clause} ORDER BY h.played_ms DESC,h.guid ASC LIMIT 10`, [period,...params]);
    if (rows.length) {
      if (new Set(rows.map(r => String(r.guid))).size !== rows.length) throw new RankingError("invalid_data");
      const entries = rankedEntries(rows.filter(r => String(r.score) !== "0"));
      if (total) return { ...base, entries, state: "ready", lastRecordedAt: base.fetchedAt };
      const window = trackingWindow(month, rows[0].since, rows[0].latest, now);
      if (!window) throw new RankingError("invalid_data");
      return { ...base, ...window, entries, state: rows.some(r => Number(r.incomplete)) ? "partial" : window.state };
    }
    if (total) return { ...base, state: "ready", lastRecordedAt: base.fetchedAt };
  }

  // The dated cut is already grouped across every eligible character before LIMIT.
  // Check names and staff again without ever returning a login name or account key.
  const saved = total ? lifetime : december;
  if ((!total && month !== december.month) || Date.parse(saved.recordedAt) > now.getTime()) {
    if (total) throw new RankingError("not_ready");
    return base;
  }
  const ids = saved.leaders.map(r => r.guid);
  if (saved.groupBy !== "account" || !ids.length || ids.length > 10 || new Set(ids).size !== ids.length ||
      !Number.isFinite(Date.parse(saved.recordedAt))) throw new RankingError("invalid_data");
  const [characters] = await db.execute<RowDataPacket[]>(`SELECT guid,name,class_id FROM characters_public
    WHERE source='new' AND guid IN (${ids.map(() => "?").join(",")})`, ids);
  const rows = saved.leaders.flatMap(({ guid, name, seconds }) => {
    if (!allowed.player(guid)) return [];
    const character = characters.find(c => Number(c.guid) === guid && c.name === name);
    if (!Number.isSafeInteger(seconds) || seconds <= 0) throw new RankingError("invalid_data");
    return character ? [{ ...character, score: BigInt(seconds) * BigInt(1000) }] : [];
  });
  if (!rows.length) throw new RankingError("not_ready");
  return { ...base, entries: rankedEntries(rows), characterCount: saved.characters,
    trackingSince: total ? null : december.trackingSince, lastRecordedAt: saved.recordedAt,
    state: total && rows.length === ids.length ? "ready" : "partial" };
}
