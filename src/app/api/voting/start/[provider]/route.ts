import { requireSameOrigin } from "@/lib/voting/service";
import { requireAccountSession } from "@/lib/account-session";
import { configuredWebLedger } from "@/lib/voting/web-ledger";
import { beginVote } from "@/lib/voting/confirmed";
import { voteFailure, voteJson } from "@/lib/voting/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request, context: { params: Promise<{ provider: string }> }) {
  try {
    requireSameOrigin(request);
    const { provider } = await context.params;
    const { accountId } = await requireAccountSession(request);
    const ledger = configuredWebLedger();
    if (!ledger) return voteJson({code:"not_ready"},503);
    return voteJson(await beginVote(ledger,accountId,provider));
  } catch (error) { return voteFailure(error); }
}
