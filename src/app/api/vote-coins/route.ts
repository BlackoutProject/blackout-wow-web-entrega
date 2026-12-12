import { authenticatedVoteUser, requireSameOrigin } from "@/lib/voting/service";
import { voteDatabase } from "@/lib/voting/database";
import { clickSummary, creditClick } from "@/lib/voting/clicks";
import { limitedJson, voteFailure, voteJson } from "@/lib/voting/http";
import { requireAccountSession } from "@/lib/account-session";
import { configuredWebLedger } from "@/lib/voting/web-ledger";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const web = configuredWebLedger();
    if (web) return voteJson(await web.balance((await requireAccountSession(request)).accountId));
    const user = await authenticatedVoteUser(request,"click");
    return voteJson(await clickSummary(voteDatabase("click"),user));
  }
  catch(error) { return voteFailure(error); }
}
export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const body = await limitedJson(request);
    const web = configuredWebLedger();
    const result = web ? await web.credit((await requireAccountSession(request)).accountId, body)
      : await saveDatabaseClick(request, body);
    return voteJson(result, result.code === "cooldown" ? 409 : 200);
  } catch(error) { return voteFailure(error); }
}

async function saveDatabaseClick(request: Request, body: unknown) {
  const user = await authenticatedVoteUser(request, "click");
  return creditClick(voteDatabase("click"), user, body);
}
