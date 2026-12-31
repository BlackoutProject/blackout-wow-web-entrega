import { requireAccountSession } from "@/lib/account-session";
import { isActivityOwner } from "@/lib/owner-activity";
import { withRewards } from "@/lib/voting/confirmed";
import { limitedJson, voteFailure, voteJson } from "@/lib/voting/http";
import { requireSameOrigin } from "@/lib/voting/service";
import { ownerMailbox, parseDelivery, personalBalance } from "@/lib/voting/token-mail";
import { configuredWebLedger } from "@/lib/voting/web-ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const identity = await requireAccountSession(request);
    if (!isActivityOwner(identity)) return voteJson({code:"forbidden"},403);
    const order = parseDelivery(await limitedJson(request,512));
    const ledger = configuredWebLedger();
    if (!ledger) return voteJson({code:"mail_unavailable"},503);
    const receipt = await ownerMailbox(identity,order);
    const summary = await ledger.balance(identity.accountId);
    if (summary.balance === null) return voteJson({code:"mail_unavailable"},503);
    return voteJson(await personalBalance(identity,withRewards(summary,identity.accountId),receipt));
  } catch (error) { return voteFailure(error); }
}
