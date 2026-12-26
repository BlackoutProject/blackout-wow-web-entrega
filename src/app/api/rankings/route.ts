import { freshRead } from "@/lib/fresh-read";
import { parseRankingQuery, rankingPrize, RankingError, utcMonth, type RankingMetric, type MonthlyRanking } from "@/lib/rankings/protocol";
import { readLifetime } from "@/lib/rankings/lifetime";
import { readMonthlyRanking } from "@/lib/rankings/service";
import { voterCharacters } from "@/lib/rankings/voter-characters";
import { configuredWebLedger } from "@/lib/voting/web-ledger";
import { withArmoryDatabase } from "@/lib/armory/database";
import { readEligibility } from "@/lib/rankings/eligibility";

export const runtime = "nodejs";
// The first query after midnight must not reuse a still-open month's cached score.
type GameMetric = Exclude<RankingMetric, "votes">;
const cachedRanking = freshRead<[GameMetric, string, string], MonthlyRanking>(
  (metric, month) => readMonthlyRanking(metric, month), 60_000);
const cachedLifetime = freshRead((metric: GameMetric) => readLifetime(metric), 60_000);
// Everybody sees the same list. Eligibility applies to the ranked accounts,
// never to the person reading it. Keep the private wallet out of this route.
const cachedVotes = freshRead<[string, string], MonthlyRanking>(async month => {
  const ledger = configuredWebLedger();
  if (!ledger) return month === "total" ? readLifetime("votes") : readMonthlyRanking("votes", month);
  const allowed = await withArmoryDatabase(readEligibility);
  if (!allowed) throw new RankingError("not_ready");
  const board = await ledger.ranking(month, async (keys, tied) => {
    const directory = await voterCharacters(keys, undefined, tied);
    for (const [key, profile] of directory.profiles) {
      if (!allowed.player(profile.guid)) directory.profiles.delete(key);
    }
    return directory;
  }, allowed.wallet, "coins");
  // Use a public character name or a fallback alias, never publish their mapping.
  for (const entry of board.entries) if (entry.guid) delete entry.alias;
  return board;
}, 5_000);
export async function GET(request: Request) {
  try {
    const now = new Date();
    const { metric, month, scope } = parseRankingQuery(new URL(request.url).searchParams, now);
    if (process.env.RANKINGS_ENABLED !== "true") throw new RankingError("not_ready");
    const asOf = utcMonth(now);
    let result: MonthlyRanking;
    if (metric === "votes") {
      result = await cachedVotes(scope === "total" || !new URL(request.url).searchParams.has("month") ? "total" : month, asOf);
    } else {
      result = await (scope === "total" ? cachedLifetime(metric) : cachedRanking(metric, month, asOf));
    }
    return Response.json({ ...result, prize: rankingPrize(result, now) },
      { headers: { "Cache-Control": "private, no-store", Vary: "Authorization" } });
  } catch (error) {
    const known = error instanceof RankingError;
    return Response.json({ code: known ? error.code : "temporarily_unavailable" }, { status: known ? error.status : 503, headers: { "Cache-Control": "no-store" } });
  }
}
