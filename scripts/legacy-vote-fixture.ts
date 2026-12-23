// Build historical records for isolated migration tests only.
import type { Pool, RowDataPacket } from "mysql2/promise";
import { clickSummary } from "../src/lib/voting/clicks";
import { voteDirectory } from "../src/lib/voting/directory";
import { digest, VoteError } from "../src/lib/voting/protocol";
import { nextVoteTime } from "../src/lib/voting/cooldowns";

type Row = RowDataPacket & Record<string, unknown>;
export function parseClick(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new VoteError("invalid_request");
  const input = body as Record<string,unknown>;
  // Neither identity nor coin amount can be supplied by the browser.
  if (Object.keys(input).some(key => key !== "provider" && key !== "requestId")) throw new VoteError("invalid_request");
  const provider = voteDirectory.find(site => site.key === input.provider);
  if (!provider || typeof input.requestId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.requestId)) throw new VoteError("invalid_request");
  return { provider, requestId: input.requestId.toLowerCase() };
}

/** Serialize the entire account across processes/tabs, including retries on different sites. */
export async function creditClick(db: Pool, user: string, body: unknown) {
  const {provider,requestId} = parseClick(body);
  const connection = await db.getConnection();
  const lock = "bwc:" + digest(user).toString("hex").slice(0, 60);
  let locked = false, broken = false;
  try {
    const [result] = await connection.execute<Row[]>("SELECT GET_LOCK(?, 3) AS acquired", [lock]);
    if (Number(result[0].acquired) !== 1) throw new VoteError("busy", 503);
    locked = true;
    // Check idempotency first: a retry must confirm the original credit even during cooldown.
    const [existing] = await connection.execute<Row[]>("SELECT provider_key FROM blackout_vote_click WHERE portal_user_id=? AND request_id=?", [user,requestId]);
    if (existing.length) {
      if (existing[0].provider_key !== provider.key) throw new VoteError("conflicting_click",409);
      return {...await clickSummary(connection,user),credited:false,code:"already_recorded",url:provider.url};
    }
    const [recent] = await connection.execute<Row[]>(`SELECT MAX(created_at) AS latest,UTC_TIMESTAMP(6) AS now FROM blackout_vote_click
      WHERE portal_user_id=? AND provider_key=?`, [user,provider.key]);
    const latest = recent[0].latest as Date | null;
    if (latest && nextVoteTime(provider.key, latest).getTime() > (recent[0].now as Date).getTime())
      return {...await clickSummary(connection,user),credited:false,code:"cooldown",url:provider.url};
    // Explicit UTC avoids dependence on the database session's local timezone.
    // Autocommit persists the row before the lock is released; no UPDATE/DELETE grants needed.
    await connection.execute("INSERT INTO blackout_vote_click (portal_user_id,provider_key,request_id,points,created_at) VALUES (?,?,?,1,UTC_TIMESTAMP(6))", [user,provider.key,requestId]);
    return {...await clickSummary(connection,user),credited:true,code:"credited",url:provider.url};
  } finally {
    if (locked) {
      try {
        const [released] = await connection.execute<Row[]>("SELECT RELEASE_LOCK(?) AS released", [lock]);
        broken = Number(released[0].released) !== 1;
      } catch { broken = true; }
    }
    if (broken) connection.destroy(); else connection.release();
  }
}
