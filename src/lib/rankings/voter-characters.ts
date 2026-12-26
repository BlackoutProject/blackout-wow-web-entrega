import "server-only";
import { createHash } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { withArmoryDatabase, type ReadConnection } from "../armory/database";
import matches from "../../data/rankings/2026-12-first-characters.json";

type Profile = { guid: string; name: string; class_id: number };
export type VoterDirectory = { source: "live" | "2026-12-12"; profiles: Map<string, Profile> };
type Row = RowDataPacket & Profile;
const snapshot = new Set(matches);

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

export async function voterCharacters(keys: string[], db?: ReadConnection, tied: string[] = []): Promise<VoterDirectory> {
  if ((!keys.length && !tied.length) || keys.length > 10 || [...keys,...tied].some(k => !/^[0-9a-f]{64}$/.test(k)))
    throw Error("invalid_roster_lookup");
  if (!db) return withArmoryDatabase(connection => voterCharacters(keys, connection, tied));
  const [[status]] = await db.execute<RowDataPacket[]>(`SELECT @@server_uuid AS server_id, EXISTS(
    SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA='blackout_armory'
    AND TABLE_NAME='ranking_first_character') AS live`);
  if (Number(status.live)) {
    const candidates = new Set([...keys,...tied]);
    const [rows] = await db.execute<(Row & { wallet_key: string })[]>(`SELECT r.wallet_key,CAST(c.guid AS CHAR) AS guid,c.name,c.class_id
      FROM ranking_first_character r JOIN characters_public c ON c.source='new' AND c.guid=r.guid
      WHERE r.wallet_key IN (${Array.from(candidates, () => "?").join(",")}) ORDER BY c.guid`, [...candidates]);
    const profiles = new Map<string, Profile>();
    for (const row of rows) {
      if (!candidates.has(row.wallet_key) || profiles.has(row.wallet_key)) throw Error("ambiguous_roster");
      profiles.set(row.wallet_key, { guid: row.guid, name: row.name, class_id: row.class_id });
    }
    return { profiles, source: "live" };
  }
  const [roster] = await db.execute<Row[]>("SELECT CAST(c.guid AS CHAR) AS guid,c.name,c.class_id FROM characters_public c WHERE c.source='new' ORDER BY c.guid");
  // Resolve only the first characters needed at the tie boundary. Recheck
  // selected matches against the whole roster to reject ambiguous links.
  const selected = new Set(keys);
  for (let i=0; tied.length && i<roster.length && selected.size<10; i+=16) {
    const matches = matchFirstCharacters(tied, roster.slice(i,i+16), status.server_id, snapshot);
    for (const [key] of [...matches].sort((a,b) => Number(a[1].guid) - Number(b[1].guid))) {
      selected.add(key);
      if (selected.size === 10) break;
    }
  }
  return { source: "2026-12-12", profiles: matchFirstCharacters([...selected], roster, status.server_id, snapshot) };
}
