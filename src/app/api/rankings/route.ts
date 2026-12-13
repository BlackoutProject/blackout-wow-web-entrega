import { freshRead } from "@/lib/fresh-read";
import { AccountSessionError, requireAccountSession } from "@/lib/account-session";
import { parseRankingQuery, rankingPrize, RankingError, type RankingMetric, type LifetimeMetric } from "@/lib/rankings/protocol";
import { readLifetime } from "@/lib/rankings/lifetime";
import { readMonthlyRanking } from "@/lib/rankings/service";
import { voterCharacters } from "@/lib/rankings/voter-characters";
import { configuredWebLedger } from "@/lib/voting/web-ledger";
import { withArmoryDatabase } from "@/lib/armory/database";
import { readEligibility } from "@/lib/rankings/eligibility";

export const runtime = "nodejs";
const cachedRanking = freshRead((metric: RankingMetric, month: string) => readMonthlyRanking(metric, month), 60_000);
const cachedLifetime = freshRead((metric: LifetimeMetric) => readLifetime(metric), 60_000);
const cachedVotes = freshRead(async (month: string) => {
  const ledger = configuredWebLedger();
  if (!ledger) return readMonthlyRanking("votes", month);
  const allowed = await withArmoryDatabase(readEligibility);
  if (!allowed) throw new RankingError("not_ready");
  return ledger.ranking(month, async keys => {
    const directory = await voterCharacters(keys);
    for (const [key, profile] of directory.profiles) {
      if (!allowed.player(profile.guid)) directory.profiles.delete(key);
    }
    return directory;
  }, allowed.wallet);
}, 5_000);
export async function GET(request: Request) {
  try {
    const now = new Date();
    const { metric, month, scope } = parseRankingQuery(new URL(request.url).searchParams, now);
    // Validate before reading or returning cached account rankings, on every request.
    if (metric === "votes") await requireAccountSession(request);
    if (process.env.RANKINGS_ENABLED !== "true") throw new RankingError("not_ready");
    const result = await (scope === "total" ? cachedLifetime(metric) : metric === "votes" ? cachedVotes(month) : cachedRanking(metric, month));
    return Response.json({ ...result, prize: rankingPrize(result, now) },
      { headers: { "Cache-Control": "private, no-store", Vary: "Authorization" } });
  } catch (error) {
    const known = error instanceof RankingError || error instanceof AccountSessionError;
    return Response.json({ code: known ? error.code : "temporarily_unavailable" }, { status: known ? error.status : 503, headers: { "Cache-Control": "no-store" } });
  }
}
