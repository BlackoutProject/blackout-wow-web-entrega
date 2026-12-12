import { unstable_cache } from "next/cache";
import { AccountSessionError, requireAccountSession } from "@/lib/account-session";
import { parseRankingQuery, RankingError, type RankingMetric } from "@/lib/rankings/protocol";
import { readMonthlyRanking } from "@/lib/rankings/service";

export const runtime = "nodejs";
const cachedRanking = unstable_cache((metric: RankingMetric, month: string) => readMonthlyRanking(metric, month), ["monthly-rankings-v1"], { revalidate: 60 });
export async function GET(request: Request) {
  try {
    const { metric, month } = parseRankingQuery(new URL(request.url).searchParams);
    // Validate before reading or returning cached account rankings, on every request.
    if (metric === "votes") await requireAccountSession(request);
    if (process.env.RANKINGS_ENABLED !== "true") throw new RankingError("not_ready");
    const result = await cachedRanking(metric, month);
    return Response.json(result, { headers: { "Cache-Control": "private, no-store", Vary: "Authorization" } });
  } catch (error) {
    const known = error instanceof RankingError || error instanceof AccountSessionError;
    return Response.json({ code: known ? error.code : "temporarily_unavailable" }, { status: known ? error.status : 503, headers: { "Cache-Control": "no-store" } });
  }
}
