import "server-only";
import { randomBytes } from "node:crypto";
import { voteDirectory, type VoteClickSummary, type VoteDirectoryKey } from "./directory";
import { digest, VoteError } from "./protocol";
import type { webLedger } from "./web-ledger";
import { callbackConfig, callbackUrl } from "./verified-callbacks";

type Ledger = Pick<ReturnType<typeof webLedger>, "balance" | "credit">;
const vtop = "vtop100";
const lifetime = 60 * 60 * 1000;

export function rewardMode(key: VoteDirectoryKey) {
  if (key === vtop && process.env.VTOP100_REWARDS !== "off") return "check";
  return callbackConfig(key) ? "callback" : null;
}

// A directory entry alone never enables points. Keep all receipts, even when
// the provider no longer offers a reliable way to verify new votes.
export function withRewards<T extends VoteClickSummary>(summary: T, account?: string) {
  return { ...summary, voteScope: account ? digest("vote-scope:"+account).toString("hex").slice(0,24) : undefined, providers: summary.providers.map(p => {
    const verification = account && summary.balance !== null ? rewardMode(p.key) : null;
    return { ...p, verification, nextVoteAt: verification ? p.nextVoteAt : null };
  }) };
}

function playerCode(account: string, attempt: string) {
  return digest("blackout:vtop100:15675:" + account + ":" + attempt).toString("hex").slice(0, 40);
}

// Fit a stable provider receipt into the SQL ledger's existing UUID-shaped
// idempotency field. Neither the account nor the receipt is chosen by the client.
export function receiptId(provider: string, externalId: string) {
  const bytes = digest("blackout:verified:" + provider + ":" + externalId).subarray(0,16);
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = bytes.toString("hex");
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
}

export async function beginVote(ledger: Ledger, account: string, provider: string) {
  const site = voteDirectory.find(s => s.key === provider);
  if (!site || !rewardMode(site.key)) throw new VoteError("provider_unavailable",409);
  const state = await ledger.balance(account);
  const entry = state.providers.find(p => p.key === provider);
  if (!entry || state.balance === null) throw new VoteError("not_ready",503);
  if (entry.nextVoteAt) throw new VoteError("cooldown",409);
  const now = Date.now();
  if (site.key === vtop) {
    const attempt = now + "." + randomBytes(18).toString("hex");
    return { attempt, expires: now + lifetime, url: site.url + "/" + playerCode(account,attempt) };
  }
  return callbackUrl(site, account, now);
}

export async function checkVote(ledger: Ledger, account: string, provider: string, body: unknown) {
  if (provider !== vtop || rewardMode(vtop) !== "check") throw new VoteError("provider_unavailable",409);
  if (!body || typeof body !== "object" || Object.keys(body).length !== 1 || !("attempt" in body))
    throw new VoteError("invalid_request");
  const {attempt} = body;
  if (typeof attempt !== "string" || !/^\d{13}\.[a-f0-9]{36}$/.test(attempt)) throw new VoteError("invalid_request");
  const issued = Number(attempt.slice(0,13));
  if (issued > Date.now() + 5000 || Date.now() - issued >= lifetime) throw new VoteError("expired_vote",410);
  const player = playerCode(account, attempt);
  // Query the official status, never a URL or verdict supplied by the browser.
  // A read-only check can be retried if SQL or the network is unavailable.
  // Only Blackout consumes the receipt, atomically in the existing SQL ledger.
  const response = await fetch("https://vtop100.com/api/v1/vote/15675/" + player, {
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(6000),
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new VoteError("verification_unavailable",503);
  const data = await response.json();
  if (data?.ok !== true || data.server !== 15675 || data.user !== player || typeof data.voted !== "boolean")
    throw new VoteError("verification_unavailable",503);
  if (!data.voted) return null;
  const at = typeof data.voted_at === "string" && /(?:Z|[+-]\d\d:\d\d)$/.test(data.voted_at) ?
    Date.parse(data.voted_at) : NaN;
  if (!Number.isFinite(at) || at < issued - 5000 || at > Date.now() + 30000 ||
      at >= issued + lifetime || data.claimed !== false || data.reward !== false || data.test)
    throw new VoteError("invalid_confirmation",409);
  const result = await ledger.credit(account, { provider, requestId: receiptId(provider,player) });
  return withRewards(result,account);
}
