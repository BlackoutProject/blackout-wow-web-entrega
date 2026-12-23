import { authenticatedVoteUser, requireSameOrigin, startVote } from "@/lib/voting/service";
import { voteFailure, voteJson } from "@/lib/voting/http";
import { configuredWebLedger } from "@/lib/voting/web-ledger";
import { requireAccountSession } from "@/lib/account-session";
import { voterNetwork } from "@/lib/voting/gamestop200";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request, context: { params: Promise<{ provider: string }> }) {
  try {
    const received = Date.now();
    requireSameOrigin(request);
    const { provider } = await context.params;
    const web = configuredWebLedger();
    if (web) {
      const { accountId } = await requireAccountSession(request);
      return voteJson(await web.start(accountId, provider, voterNetwork(request), received));
    }
    return voteJson(await startVote(await authenticatedVoteUser(request), provider));
  } catch (error) { return voteFailure(error); }
}
