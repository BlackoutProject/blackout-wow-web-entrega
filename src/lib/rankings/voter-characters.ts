import "server-only";
import { createHash } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { withArmoryDatabase, type ReadConnection } from "../armory/database";
import matches from "../../data/rankings/first-characters.json";
import type { VoterRosterSource } from "./protocol";

type Profile = { guid: string; name: string; class_id: number };
export type VoterCandidate = { key: string; score: number };
export type VoterDirectory = { source: VoterRosterSource; profiles: Map<string, Profile> };
type Row = RowDataPacket & Profile;
const snapshot = new Set(matches.codes);
const snapshotDate = new Date(matches.date).toISOString().slice(0, 10) as VoterRosterSource;

// Only the server sees wallet keys. The dated export is an unordered set of
// commitments, with no IDs or names. A changed name, GUID or database fails closed.
// The server UUID namespaces this snapshot, it is not an authentication secret.
export function matchFirstCharacters(keys: string[], roster: Profile[], serverId: string, codes: Set<string>) {
  const profiles = new Map<string, Profile>();
  const candidates = roster.map(row => ({
    row, suffix: ":" + row.guid + ":" + Buffer.from(row.name, "utf8").toString("hex").toUpperCase(),
  }));
  for (const key of keys) {
    const prefix = createHash("sha256").update("blackout-voter-v1:" + serverId + ":" + key);
    const matches = candidates.filter(c => codes.has(prefix.copy().update(c.suffix).digest("hex")));
    if (matches.length === 1) profiles.set(key, matches[0].row);
  }
  return profiles;
}

// Candidates are ordered by score, the current roster by GUID. Stop only after
// ten confirmed matches. A large tie (e.g. the opening gift) need not be fully scanned.
export function matchRankedCharacters(candidates: VoterCandidate[], roster: Profile[], serverId: string,
  codes: Set<string>, eligible: (guid: string) => boolean) {
  const profiles = new Map<string, Profile>();
  const groups = new Map<number, string[]>();
  for (const {key, score} of candidates) {
    if (!groups.has(score)) groups.set(score, []);
    groups.get(score)!.push(key);
  }
  for (const keys of groups.values()) {
    const batch = keys.length <= 10 ? roster.length : 16;
    for (let i = 0; i < roster.length; i += batch) {
      const matches = matchFirstCharacters(keys, roster.slice(i, i + batch), serverId, codes);
      if (!matches.size) continue;
      // Recheck the whole roster to reject ambiguous links spanning two batches.
      const confirmed = batch >= roster.length ? matches : matchFirstCharacters([...matches.keys()], roster, serverId, codes);
      for (const [key, profile] of [...confirmed].sort((a,b) => Number(a[1].guid) - Number(b[1].guid))) {
        if (!eligible(profile.guid)) continue;
        profiles.set(key, profile);
        if (profiles.size === 10) return profiles;
      }
    }
  }
  return profiles;
}

export async function voterCharacters(ranked: VoterCandidate[], eligible: (guid: string) => boolean, db?: ReadConnection): Promise<VoterDirectory> {
  if (!db) return withArmoryDatabase(connection => voterCharacters(ranked, eligible, connection));
  const candidates = new Set(ranked.map(row => row.key));
  if (!ranked.length || candidates.size !== ranked.length || ranked.some(({key}) => !/^[0-9a-f]{64}$/.test(key)))
    throw Error("invalid_roster_lookup");
  const [[status]] = await db.execute<RowDataPacket[]>(`SELECT @@server_uuid AS server_id, EXISTS(
    SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA='blackout_armory'
    AND TABLE_NAME='ranking_first_character') AS live`);
  if (Number(status.live)) {
    const [rows] = await db.execute<(Row & { wallet_key: string })[]>(`SELECT r.wallet_key,CAST(c.guid AS CHAR) AS guid,c.name,c.class_id
      FROM ranking_first_character r JOIN characters_public c ON c.source='new' AND c.guid=r.guid
      WHERE c.guid>0 AND TRIM(c.name)<>'' AND r.wallet_key IN (${Array.from(candidates, () => "?").join(",")}) ORDER BY c.guid`, [...candidates]);
    const profiles = new Map<string, Profile>();
    for (const row of rows) {
      if (!candidates.has(row.wallet_key) || profiles.has(row.wallet_key)) throw Error("ambiguous_roster");
      if (eligible(row.guid)) profiles.set(row.wallet_key, { guid: row.guid, name: row.name, class_id: row.class_id });
    }
    return { profiles, source: "live" };
  }
  const [roster] = await db.execute<Row[]>("SELECT CAST(c.guid AS CHAR) AS guid,c.name,c.class_id FROM characters_public c WHERE c.source='new' AND c.guid>0 AND TRIM(c.name)<>'' ORDER BY c.guid");
  return { source: snapshotDate, profiles: matchRankedCharacters(ranked, roster, status.server_id, snapshot, eligible) };
}
