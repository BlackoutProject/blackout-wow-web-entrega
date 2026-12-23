import { authenticatedVoteUser, requireSameOrigin } from "@/lib/voting/service";
import { voteDatabase } from "@/lib/voting/database";
import { clickSummary } from "@/lib/voting/clicks";
import { voteFailure, voteJson } from "@/lib/voting/http";
import { requireAccountSession } from "@/lib/account-session";
import { configuredWebLedger } from "@/lib/voting/web-ledger";
import { voterNetwork } from "@/lib/voting/gamestop200";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const web = configuredWebLedger();
    if (web) return voteJson(await web.balance((await requireAccountSession(request)).accountId, voterNetwork(request)));
    const user = await authenticatedVoteUser(request,"click");
    return voteJson(await clickSummary(voteDatabase("click"),user));
  }
  catch(error) { return voteFailure(error); }
}
export async function POST(request: Request) {
  // Old tabs and direct requests can never issue a receipt.
  try {
    requireSameOrigin(request);
    return voteJson({ code: "verification_required", credited: false }, 410);
  } catch (error) { return voteFailure(error); }
}
