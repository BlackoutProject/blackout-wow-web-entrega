import "server-only";
import { VoteError } from "./protocol";
import type { VerifiedVote, VoteProviderConfig } from "./types";

// The directory's polling API works without a Gold subscription. Its
// per-listing key is held only in production, never in the player's URL.
export function x100Polling(key: string | undefined): VoteProviderConfig | null {
  if (!key || !/^[!-~]{24,512}$/.test(key)) return null;
  return { key:"x100top", mode:"lookup", minimumCooldown:43200, secret:key,
    voteUrl:"https://x100top.com/vote/blackout-wow-custom/?user={token}" };
}

export async function x100Proof(config: VoteProviderConfig, attempt: { token:string; created:number }, now: number): Promise<VerifiedVote | null> {
  const url = new URL("https://x100top.com/api/vote-check");
  url.searchParams.set("key",config.secret);
  url.searchParams.set("user",attempt.token);
  const response = await fetch(url,{ cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6000) });
  if (!response.ok) throw new VoteError("temporarily_unavailable",503);
  const value = await response.json();
  if (value?.voted === false) return null;
  if (value?.voted !== true || typeof value.voted_at !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value.voted_at) ||
      (value.user !== undefined && value.user !== attempt.token)) throw new VoteError("invalid_vote");
  const at = Date.parse(value.voted_at);
  if (!Number.isFinite(at) || at <= attempt.created || at > now) return null;
  return {token:attempt.token,eventId:attempt.token,votedAt:new Date(at)};
}
