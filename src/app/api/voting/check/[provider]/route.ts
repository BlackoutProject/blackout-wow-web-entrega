import { requireAccountSession } from "@/lib/account-session";
import { requireSameOrigin } from "@/lib/voting/service";
import { checkVote } from "@/lib/voting/confirmed";
import { configuredWebLedger } from "@/lib/voting/web-ledger";
import { limitedJson, voteFailure, voteJson } from "@/lib/voting/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request, context: { params: Promise<{ provider: string }> }) {
  try {
    requireSameOrigin(request);
    const { provider } = await context.params;
    const { accountId } = await requireAccountSession(request);
    const ledger = configuredWebLedger();
    if (!ledger) return voteJson({code:"not_ready"},503);
    const result = await checkVote(ledger,accountId,provider,await limitedJson(request));
    if (!result) return voteJson({code:"awaiting_vote"},202);
    return voteJson(result, result.code === "cooldown" ? 409 : result.code === "queued" ? 202 : 200);
  } catch (error) { return voteFailure(error); }
}
