import type { Pool, PoolConnection, RowDataPacket } from "mysql2/promise";
import { voteDirectory, type VoteClickSummary } from "./directory";
import { nextVoteTime } from "./cooldowns";

type Row = RowDataPacket & Record<string, unknown>;
// Historical SQL wallets are read-only. Only the verified pipeline can issue new coins.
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
    history: history.map(row => ({id:String(row.id),provider:voteDirectory.find(site => site.key === row.provider_key)?.name ?? String(row.provider_key),at:(row.created_at as Date).toISOString(),points:Number(row.points)})),
  };
}
