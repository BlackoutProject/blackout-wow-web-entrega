import { requireAccountSession } from "@/lib/account-session";
import { requireSameOrigin } from "@/lib/voting/service";
import { voterNetwork } from "@/lib/voting/gamestop200";
import { configuredWebLedger } from "@/lib/voting/web-ledger";
import { voteFailure, voteJson } from "@/lib/voting/http";
import { VoteError } from "@/lib/voting/protocol";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const { accountId } = await requireAccountSession(request);
    const web = configuredWebLedger();
    if (!web) throw new VoteError("not_ready", 503);
    return voteJson(await web.checkGamesTop(accountId, voterNetwork(request)));
  } catch (error) { return voteFailure(error); }
}
