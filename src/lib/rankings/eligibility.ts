import "server-only";
import { createHash } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import type { ReadConnection } from "../armory/database";
import { RankingError } from "./protocol";

// No account IDs, names or permission levels enter the ranking response.
// The server UUID binds the filter to its source. Keep all codes on the server.
export function rankingEligibility(serverId: string, codes: string[]) {
  const mask = (tag: string) => createHash("sha256")
    .update("blackout-omit-v1:" + serverId + ":" + tag).digest("hex").slice(0,24);
  const hidden = new Set(codes);
  if (!serverId || !hidden.delete(mask("check")) || codes.some(code => !/^[a-f0-9]{24}$/.test(code))) {
    throw new RankingError("not_ready");
  }
  // Filter in SQL before LIMIT. The two sources use different numeric identifiers.
  function sql(field: "c.guid" | "v.account_sort") {
    const tag = field === "c.guid" ? "player" : "portal";
    const params = [...hidden];
    const clause = params.length
      ? ` AND LEFT(SHA2(CONCAT('blackout-omit-v1:',@@server_uuid,':${tag}:',${field}),256),24) NOT IN (${params.map(() => "?").join(",")})`
      : "";
    return { clause, params };
  }
  return {
    sql,
    counterKey: (guid: number, name: string) => createHash("sha256")
      .update("kills-dec26:" + serverId + ":" + guid + ":" + name).digest("hex").slice(0, 24),
    player: (guid: number | string) => !hidden.has(mask("player:" + guid)),
    wallet: (key: string) => !hidden.has(mask("wallet:" + key)),
  };
}

export async function readEligibility(db: ReadConnection) {
  const [[state]] = await db.execute<RowDataPacket[]>(`SELECT @@server_uuid AS server_id, EXISTS(
    SELECT 1 FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA='blackout_armory'
    AND ROUTINE_NAME='read_ranking_exclusions' AND ROUTINE_TYPE='PROCEDURE') AS live`);
  if (!state?.server_id) throw new RankingError("not_ready");
  if (Number(state.live) === 0) return null;
  const [results] = await db.execute<RowDataPacket[][]>("CALL blackout_armory.read_ranking_exclusions()");
  return rankingEligibility(state.server_id, results[0].map(row => row.code));
}
