import "server-only";
import { createHash } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import type { ReadConnection } from "../armory/database";
import matches from "../../data/showroom-matches.json";
import { characterName, currentChoices } from "./roster";

type RealmCharacter = { source: string; guid: number; name: string; level: number };
const codes = new Set(matches.codes);

// A dated association is only a shortcut to a public Armory preview. It never
// authorizes account operations, changes in the game or access to private data.
export function matchRoster(rows: RealmCharacter[], serverId: string, accountId: string,
  api: Map<number, Set<string>>, directory: ReadonlySet<string> = codes) {
  if (!serverId || !/^[1-9]\d{0,19}$/.test(accountId)) throw Error("invalid_roster_identity");
  const prefix = createHash("sha256").update("blackout-room-v1:" + serverId + ":" + accountId + ":");
  const confirmed = new Map(api);
  for (const row of rows) {
    if (row.source !== "new") continue;
    const hex = Buffer.from(row.name, "utf8").toString("hex").toUpperCase();
    const code = prefix.copy().update(row.guid + ":" + hex).digest("hex");
    if (directory.has(code)) confirmed.set(row.guid, new Set([characterName(row.name)]));
  }
  return currentChoices(confirmed, rows);
}

export async function readRoster(db: ReadConnection, accountId: string, api: Map<number,Set<string>> | null) {
  const [[state]] = await db.execute<RowDataPacket[]>(`SELECT @@server_uuid AS server_id, EXISTS(
    SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()
    AND TABLE_NAME='showroom_characters_private') AS live`);
  if (Number(state.live)) {
    const [rows] = await db.execute<RowDataPacket[]>(`SELECT c.guid,c.name,c.level
      FROM showroom_characters_private r JOIN characters_public c ON c.source='new' AND c.guid=r.guid
      WHERE r.account_key=SHA2(CONCAT('blackout-room-live-v1:',?,':',r.guid),256) ORDER BY c.guid`, [accountId]);
    return rows.map(({guid,name,level}) => ({id:guid,name,level}));
  }
  const [roster] = await db.query<(RowDataPacket & RealmCharacter)[]>({
    sql: "SELECT source,guid,name,level FROM characters_public WHERE source='new' ORDER BY guid", timeout: 5000,
  });
  const result = matchRoster(roster, state.server_id, accountId, api ?? new Map());
  if (!result.length && !api) throw Error("roster_unavailable");
  return result;
}
