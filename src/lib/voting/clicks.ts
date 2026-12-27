import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { voteDirectory, voteReceiptDirectory, type VoteClickSummary } from "./directory";
import { digest, VoteError } from "./protocol";
import { nextVoteTime } from "./cooldowns";

type Row = RowDataPacket & Record<string, unknown>;
// Old receipts remain valid for balances, history and rankings. Only voteDirectory
// is eligible for new credits, including requests from an older browser tab.
export const voteHistoryNames: ReadonlyMap<string, string> = new Map<string, string>([
  ...voteReceiptDirectory.map(site => [site.key, site.name] as const),
  ["privateserverhub", "PrivateServerHub"],
  ["serverlist101", "ServerList101"],
  ["nostalgic", "Nostalgic.gg"],
  ["privateservers", "PrivateServers.com"],
  ["privateserversio", "PrivateServers.io"],
  ["wowservers", "WoWServers.net"],
  ["mmorpgtop", "MMORPG.top"],
  ["top100arena", "Top100Arena"],
  ["arenatop100", "ArenaTop100"],
]);

export function parseClick(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new VoteError("invalid_request");
  const input = body as Record<string,unknown>;
  // Neither identity nor coin amount can be supplied by the browser.
  if (Object.keys(input).some(key => key !== "provider" && key !== "requestId")) throw new VoteError("invalid_request");
  const provider = voteDirectory.find(site => site.key === input.provider);
  if (!provider || typeof input.requestId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.requestId)) throw new VoteError("invalid_request");
  return { provider, requestId: input.requestId.toLowerCase() };
}

export async function clickSummary(db: Pool | PoolConnection, user: string): Promise<VoteClickSummary> {
  // Read balance, history and eligibility from the same committed snapshot on GET.
  if ("getConnection" in db) {
    const connection = await db.getConnection();
    let broken = false;
    try {
      await connection.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
      await connection.query("START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY");
      const summary = await clickSummary(connection, user);
      await connection.commit();
      return summary;
    } catch (error) {
      try { await connection.rollback(); } catch { broken = true; }
      throw error;
    } finally { if (broken) connection.destroy(); else connection.release(); }
  }
  const [[balance], [history], [last], [clock]] = await Promise.all([
    db.execute<Row[]>("SELECT CAST(COALESCE(SUM(points),0) AS CHAR) AS balance FROM blackout_vote_click WHERE portal_user_id=?", [user]),
    db.execute<Row[]>("SELECT CAST(id AS CHAR) AS id,provider_key,created_at,points FROM blackout_vote_click WHERE portal_user_id=? ORDER BY created_at DESC,id DESC LIMIT 20", [user]),
    db.execute<Row[]>("SELECT provider_key,MAX(created_at) AS latest FROM blackout_vote_click WHERE portal_user_id=? GROUP BY provider_key", [user]),
    db.execute<Row[]>("SELECT UTC_TIMESTAMP(6) AS now"),
  ]);
  const now = (clock[0].now as Date).getTime();
  return {
    balance: String(balance[0].balance), serverNow: new Date(now).toISOString(),
    providers: voteDirectory.map(site => {
      const latest = last.find(row => row.provider_key === site.key)?.latest as Date | undefined;
      const next = latest ? nextVoteTime(site.key, latest).getTime() : 0;
      return {key: site.key, nextVoteAt: next > now ? new Date(next).toISOString() : null};
    }),
    history: history.map(row => ({id:String(row.id),provider:voteHistoryNames.get(String(row.provider_key)) ?? String(row.provider_key),at:(row.created_at as Date).toISOString(),points:Number(row.points)})),
  };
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
