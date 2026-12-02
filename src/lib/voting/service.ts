import "server-only";
import { randomBytes } from "node:crypto";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { voteDatabase } from "./database";
import { digest, parseProviderConfig, VoteError, voteLink } from "./protocol";
import type { VerifiedVote, VoteProviderConfig, VoteSummary } from "./types";

type Row = RowDataPacket & Record<string, unknown>;
type ProviderRow = RowDataPacket & { provider_key: string; display_name: string; points_enabled: number; cooldown_seconds: number | null };
type IntentRow = RowDataPacket & { id: string; portal_user_id: string; provider_key: string; created_at: Date; expires_at: Date };

export function providerConfig(key: string) {
  const config = parseProviderConfig(process.env.VOTING_PROVIDERS_JSON)[key];
  if (!config) throw new VoteError("provider_unavailable", 409);
  return config;
}

export async function authenticatedVoteUser(request: Request): Promise<string> {
  // Verify the existing session with the account service. Decoding a JWT alone is not authentication.
  if (process.env.VOTING_ENABLED !== "true") throw new VoteError("not_ready", 503);
  const authorization = request.headers.get("authorization") || "";
  if (authorization.length > 8192 || !/^Bearer [A-Za-z0-9._~-]+$/.test(authorization)) throw new VoteError("session_expired", 401);
  let response: Response;
  try {
    response = await fetch("https://api.blackout-wow.com/api/v1/me/game-account", {
      headers: { Authorization: authorization, Accept: "application/json" }, cache: "no-store",
      redirect: "error", signal: AbortSignal.timeout(6000),
    });
  } catch { throw new VoteError("temporarily_unavailable", 503); }
  if (response.status === 401 || response.status === 403) throw new VoteError("session_expired", 401);
  if (!response.ok) throw new VoteError("temporarily_unavailable", 503);
  const account = await response.json() as { username?: unknown; accountId?: unknown };
  if (typeof account.username !== "string" || !account.username || account.username.length > 32 ||
    (typeof account.accountId === "number" && !Number.isSafeInteger(account.accountId)) ||
    !/^[1-9][0-9]{0,19}$/.test(String(account.accountId ?? ""))) throw new VoteError("account_unlinked", 409);
  // Both fields come from the verified account service, never from browser-submitted identity.
  const [users] = await voteDatabase().execute<Row[]>(
    "SELECT CAST(id AS CHAR) AS id FROM blackout_portal_user WHERE username = ? AND account_id = ? LIMIT 2",
    [account.username, String(account.accountId)]);
  if (users.length !== 1) throw new VoteError("account_unlinked", 409);
  return String(users[0].id);
}

export function requireSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const target = new URL(request.url).origin;
  if (!origin || origin !== target) throw new VoteError("invalid_request", 403);
}

function ready(row: ProviderRow | undefined, config: VoteProviderConfig | undefined) {
  return !!row && !!config && row.points_enabled === 1 && row.cooldown_seconds !== null &&
    row.cooldown_seconds >= config.minimumCooldown;
}

export async function voteSummary(user: string): Promise<VoteSummary> {
  const db = voteDatabase();
  const configs = parseProviderConfig(process.env.VOTING_PROVIDERS_JSON);
  const [[balance], [providers], [history], [last]] = await Promise.all([
    db.execute<Row[]>("SELECT CAST(COALESCE(SUM(points),0) AS CHAR) AS balance FROM blackout_vote_ledger WHERE portal_user_id = ?", [user]),
    db.execute<ProviderRow[]>("SELECT provider_key, display_name, points_enabled, cooldown_seconds FROM blackout_vote_provider ORDER BY display_name"),
    db.execute<Row[]>(`SELECT CAST(l.id AS CHAR) AS id, p.display_name AS provider, l.verified_at, l.points
      FROM blackout_vote_ledger l JOIN blackout_vote_provider p ON p.provider_key=l.provider_key
      WHERE l.portal_user_id=? ORDER BY l.verified_at DESC,l.id DESC LIMIT 20`, [user]),
    db.execute<Row[]>("SELECT provider_key,MAX(verified_at) AS latest FROM blackout_vote_ledger WHERE portal_user_id=? GROUP BY provider_key", [user]),
  ]);
  const now = Date.now();
  return { balance: String(balance[0].balance), providers: providers.map(p => {
    const time = last.find(l => l.provider_key === p.provider_key)?.latest as Date | undefined;
    const next = time && p.cooldown_seconds ? time.getTime() + p.cooldown_seconds * 1000 : 0;
    return { key: p.provider_key, name: p.display_name,
      status: !ready(p, configs[p.provider_key]) ? "unavailable" : next > now ? "waiting" : "available",
      nextVoteAt: next > now ? new Date(next).toISOString() : null };
  }), history: history.map(h => ({ id: String(h.id), provider: String(h.provider),
    at: (h.verified_at as Date).toISOString(), points: Number(h.points) })) };
}

async function withVoteLock<T>(user: string, provider: string, action: (db: PoolConnection) => Promise<T>): Promise<T> {
  const db = await voteDatabase().getConnection();
  const lock = "bwv:" + digest(user + ":" + provider).toString("hex").slice(0, 60);
  let locked = false;
  let broken = false;
  try {
    const [result] = await db.execute<Row[]>("SELECT GET_LOCK(?, 3) AS acquired", [lock]);
    if (Number(result[0].acquired) !== 1) throw new VoteError("busy", 503);
    locked = true;
    await db.beginTransaction();
    const value = await action(db);
    await db.commit();
    return value;
  } catch (error) {
    try { await db.rollback(); } catch { broken = true; }
    throw error;
  } finally {
    if (locked && !broken) {
      try { await db.execute("SELECT RELEASE_LOCK(?)", [lock]); } catch { broken = true; }
    }
    if (broken) db.destroy(); else db.release();
  }
}

async function enabledProvider(db: PoolConnection, key: string, config: VoteProviderConfig) {
  const [rows] = await db.execute<ProviderRow[]>(
    "SELECT provider_key,display_name,points_enabled,cooldown_seconds FROM blackout_vote_provider WHERE provider_key=?", [key]);
  if (!ready(rows[0], config)) throw new VoteError("provider_unavailable", 409);
  return rows[0];
}

async function checkCooldown(db: PoolConnection, user: string, key: string, seconds: number) {
  const [rows] = await db.execute<Row[]>(`SELECT id FROM blackout_vote_ledger
    WHERE portal_user_id=? AND provider_key=? AND verified_at > DATE_SUB(UTC_TIMESTAMP(6),INTERVAL ? SECOND) LIMIT 1`,
  [user, key, seconds]);
  if (rows.length) throw new VoteError("cooldown", 409);
}

export async function startVote(user: string, key: string) {
  const config = providerConfig(key);
  return withVoteLock(user, key, async db => {
    const p = await enabledProvider(db, key, config);
    await checkCooldown(db, user, key, p.cooldown_seconds!);
    // Bound abandoned attempts too. This is separate from the provider's vote cooldown.
    const [recent] = await db.execute<Row[]>(`SELECT COUNT(*) AS count FROM blackout_vote_intent
      WHERE portal_user_id=? AND provider_key=? AND created_at>DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 1 HOUR)`, [user,key]);
    if (Number(recent[0].count) >= 5) throw new VoteError("too_many_attempts", 429);
    const token = randomBytes(18).toString("base64url");
    await db.execute(`INSERT INTO blackout_vote_intent (portal_user_id,provider_key,token_hash,created_at,expires_at)
      VALUES (?,?,?,UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR))`, [user,key,digest(token)]);
    return { url: voteLink(config, token) };
  });
}

export async function creditVote(key: string, proof: VerifiedVote) {
  const config = providerConfig(key);
  const [matches] = await voteDatabase().execute<IntentRow[]>(`SELECT CAST(id AS CHAR) AS id,
    CAST(portal_user_id AS CHAR) AS portal_user_id,provider_key,created_at,expires_at
    FROM blackout_vote_intent WHERE token_hash=? AND provider_key=? LIMIT 1`, [digest(proof.token),key]);
  const intent = matches[0];
  if (!intent) throw new VoteError("unknown_vote", 404);
  const eventHash = digest(proof.eventId);
  return withVoteLock(intent.portal_user_id, key, async db => {
    // Retry checks precede expiry and cooldown checks so a delivered callback stays idempotent.
    const [credited] = await db.execute<Row[]>(`SELECT CAST(portal_user_id AS CHAR) AS portal_user_id,
      CAST(intent_id AS CHAR) AS intent_id FROM blackout_vote_ledger
      WHERE (provider_key=? AND provider_event_hash=?) OR intent_id=? LIMIT 2`, [key,eventHash,intent.id]);
    if (credited.length) {
      if (credited.some(row => String(row.portal_user_id) !== intent.portal_user_id || String(row.intent_id) !== intent.id))
        throw new VoteError("conflicting_vote", 409);
      return { credited: false, duplicate: true };
    }
    const p = await enabledProvider(db, key, config);
    const time = proof.votedAt?.getTime() ?? Date.now();
    if (time < intent.created_at.getTime() - 120000 || time > intent.expires_at.getTime() || time > Date.now() + 120000)
      throw new VoteError("expired_vote", 410);
    await checkCooldown(db, intent.portal_user_id, key, p.cooldown_seconds!);
    await db.execute(`INSERT INTO blackout_vote_ledger
      (portal_user_id,provider_key,intent_id,provider_event_hash,points,provider_voted_at,verified_at)
      VALUES (?,?,?,?,1,?,UTC_TIMESTAMP(6))`, [intent.portal_user_id,key,intent.id,eventHash,proof.votedAt]);
    return { credited: true, duplicate: false };
  });
}
