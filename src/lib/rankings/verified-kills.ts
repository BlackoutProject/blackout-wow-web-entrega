import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import type { ReadConnection } from "../armory/database";
import type { rankingEligibility } from "./eligibility";
import captures from "../../data/rankings/2026-12-reference.json";
import { monthBounds, monthOptions, rankedEntries, RankingError, type MonthlyRanking } from "./protocol";

type Metric = "pvp" | "creatures";
type Reading = { guid: number; name: string; class_id: number; score: number; at: number };

// Without a day-one reading the difference is only a minimum. A zero reference
// means a December creation or a counter still at zero on the 12th. The server
// and character must match. Never sum overlapping reads, or use January totals.
export function confirmedCounts(metric: Metric, month: string, now: Date, readings: Reading[],
  reference: (id: number, name: string) => number[] | undefined) {
  const { start, end } = monthBounds(month);
  const latest = new Map<number, Reading>();
  for (const row of readings) {
    if (!Number.isSafeInteger(row.at) || row.at * 1000 < start.getTime() ||
      row.at * 1000 >= end.getTime() || row.at * 1000 > now.getTime()) continue;
    if (!Number.isSafeInteger(row.score) || row.score < 0) throw new RankingError("invalid_data");
    const previous = latest.get(row.guid);
    if (!previous || row.at > previous.at) latest.set(row.guid, row);
  }
  const scores: (Reading & { minimum: boolean })[] = [];
  for (const row of latest.values()) {
    const opening = reference(row.guid, row.name)?.[metric === "creatures" ? 0 : 1];
    if (opening == null || !Number.isSafeInteger(opening) || opening < 0 || row.score <= opening) continue;
    scores.push({ ...row, score: row.score - opening, minimum: opening > 0 });
  }
  scores.sort((a,b) => b.score - a.score || a.guid - b.guid);
  return rankedEntries(scores).map((entry,i) => ({ ...entry, minimum: scores[i].minimum,
    recordedAt: new Date(scores[i].at * 1000).toISOString() }));
}

export async function verifiedKills(metric: Metric, month: string, db: ReadConnection, now: Date,
  allowed: ReturnType<typeof rankingEligibility>): Promise<MonthlyRanking | null> {
  if (month !== captures.month || now.getTime() < Date.parse(captures.recordedAt)) return null;
  const { start, end } = monthBounds(month);
  // Match only the current Blackout roster. The source contains the 12th and
  // 15th counters in [creatures, pvp] order, without character or account IDs.
  const lookup: Record<string,number[]> = captures.observations;
  const [roster] = await db.execute<RowDataPacket[]>("SELECT guid,name,class_id FROM characters_public WHERE source='new'");
  const observations: Reading[] = [];
  const savedAt = Date.parse(captures.recordedAt) / 1000;
  for (const row of roster) {
    const guid = Number(row.guid);
    const saved = lookup[allowed.counterKey(guid,row.name)];
    if (!saved || !allowed.player(guid)) continue;
    observations.push({ guid, name: row.name, class_id: Number(row.class_id),
      score: saved[metric === "creatures" ? 2 : 3], at: savedAt });
  }
  if (now < end) {
    const [available] = await db.execute<RowDataPacket[]>(`SELECT 1 FROM information_schema.TABLES
      WHERE TABLE_SCHEMA='blackout_armory' AND TABLE_NAME='ranking_records_public' LIMIT 1`);
    if (available.length) {
      const [live] = await db.execute<RowDataPacket[]>(`SELECT r.guid,c.name,c.class_id,r.score
        FROM ranking_records_public r JOIN characters_public c ON c.source='new' AND c.guid=r.guid
        WHERE r.metric=? AND UNIX_TIMESTAMP()>=? AND UNIX_TIMESTAMP()<?`,
        [metric,savedAt,end.getTime()/1000]);
      for (const row of live) if (allowed.player(row.guid)) observations.push({
        guid: Number(row.guid), name: row.name, class_id: Number(row.class_id),
        score: Number(row.score), at: Math.floor(now.getTime()/1000),
      });
    }
  }
  const entries: MonthlyRanking["entries"] = confirmedCounts(metric, month, now, observations, (guid,name) => lookup[allowed.counterKey(guid,name)]);
  for (const entry of entries) {
    // Missing opening and stale closing readings are independent. Capture
    // the start before a stale reading can also mark the score incomplete.
    entry.countedFrom = entry.minimum ? captures.trackingSince : start.toISOString();
    if (entry.recordedAt && Date.parse(entry.recordedAt) < Math.floor(now.getTime()/1000)*1000) entry.minimum = true;
  }
  if (!entries.length) throw new RankingError("not_ready");
  return { metric, month, months: monthOptions(month,month,now), entries,
    state: "partial", coverage: "verified_counts", trackingSince: captures.trackingSince,
    lastRecordedAt: entries.map(e => e.recordedAt).sort().at(-1)!, fetchedAt: now.toISOString() };
}
