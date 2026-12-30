import "server-only";
import { randomBytes } from "node:crypto";
import { voteDirectory, type VoteClickSummary, type VoteDirectoryKey } from "./directory";
import { digest, VoteError } from "./protocol";
import type { webLedger } from "./web-ledger";
import { callbackConfig, callbackUrl } from "./verified-callbacks";
import { apiAttempt, apiConfig, confirmedByApi } from "./provider-checks";
import { liveProvider, pilotAccount } from "./provider-settings";

type Ledger = Pick<ReturnType<typeof webLedger>, "balance" | "credit" | "shortLink">;
const vtop = "vtop100";
const lifetime = 60 * 60 * 1000;

export function rewardMode(key: VoteDirectoryKey) {
  if (key === vtop && process.env.VTOP100_REWARDS !== "off") return "check";
  if (!liveProvider(key)) return "click";
  if (apiConfig(key)) return "check";
  return callbackConfig(key) ? "callback" : "click";
}

// Keep the same account history and deadlines when switching reward modes.
export function withRewards<T extends VoteClickSummary>(summary: T, account?: string) {
  return { ...summary, voteScope: account ? digest("vote-scope:"+account).toString("hex").slice(0,24) : undefined, providers: summary.providers.map(p => {
    const mode = rewardMode(p.key);
    const verification = mode === "click" || (account && summary.balance !== null) ? mode : null;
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

async function createLink(ledger: Ledger, account: string, site: typeof voteDirectory[number], trial: boolean) {
  const now = Date.now();
  if (site.key === vtop || apiConfig(site.key)) {
    const attempt = now + "." + randomBytes(18).toString("hex");
    const url = site.key === vtop ? site.url + "/" + playerCode(account,attempt) :
      apiAttempt(site,account,attempt,trial).url;
    return { attempt, expires: now + lifetime, url };
  }
  return callbackUrl(site,account,now,ledger,trial);
}

// The pilot runs after the ordinary click is committed. A provider outage must
// never turn that success into an error or generate a second receipt.
export async function pilotLink(ledger: Ledger, account: string, site: typeof voteDirectory[number]) {
  if (!pilotAccount(account) || rewardMode(site.key) !== "click" || site.key === vtop) return;
  try {
    const check = !!apiConfig(site.key);
    if (!check && !callbackConfig(site.key)) return;
    return {...await createLink(ledger,account,site,true),check};
  } catch { return; }
}

export async function beginVote(ledger: Ledger, account: string, provider: string) {
  const site = voteDirectory.find(s => s.key === provider);
  if (!site || rewardMode(site.key) === "click") throw new VoteError("provider_unavailable",409);
  const state = await ledger.balance(account);
  const entry = state.providers.find(p => p.key === provider);
  if (!entry || state.balance === null) throw new VoteError("not_ready",503);
  if (entry.nextVoteAt) throw new VoteError("cooldown",409);
  return createLink(ledger,account,site,false);
}

export async function checkVote(ledger: Ledger, account: string, provider: string, body: unknown) {
  const site = voteDirectory.find(s => s.key === provider);
  if (!site || rewardMode(site.key) !== "check") throw new VoteError("provider_unavailable",409);
  if (!body || typeof body !== "object" || Object.keys(body).length !== 1 || !("attempt" in body))
    throw new VoteError("invalid_request");
  const {attempt} = body;
  if (typeof attempt !== "string" || !/^\d{13}\.[a-f0-9]{36}$/.test(attempt)) throw new VoteError("invalid_request");
  const issued = Number(attempt.slice(0,13));
  if (issued > Date.now() + 5000 || Date.now() - issued >= lifetime) throw new VoteError("expired_vote",410);
  if (provider !== vtop) {
    const id = await confirmedByApi(site,account,attempt,false);
    if (!id) return null;
    return withRewards(await ledger.credit(account,{provider,requestId:receiptId(provider,id)}),account);
  }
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
