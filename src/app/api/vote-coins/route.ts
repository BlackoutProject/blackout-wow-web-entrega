import { pilotLink, rewardMode, withRewards } from "@/lib/voting/confirmed";
import { after } from "next/server";
import { authenticatedVoteUser, requireSameOrigin } from "@/lib/voting/service";
import { voteDatabase } from "@/lib/voting/database";
import { clickSummary, creditClick, parseClick } from "@/lib/voting/clicks";
import { limitedJson, voteFailure, voteJson } from "@/lib/voting/http";
import { requireAccountSession } from "@/lib/account-session";
import { configuredWebLedger } from "@/lib/voting/web-ledger";
import { personalBalance } from "@/lib/voting/token-mail";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const web = configuredWebLedger(after);
    if (web) {
      const owner = await requireAccountSession(request);
      return voteJson(await personalBalance(owner, withRewards(await web.balance(owner.accountId),owner.accountId)));
    }
    const user = await authenticatedVoteUser(request,"click");
    return voteJson(withRewards(await clickSummary(voteDatabase("click"),user)));
  }
  catch(error) { return voteFailure(error); }
}

export async function POST(request: Request) {
  let stage = "request";
  try {
    requireSameOrigin(request);
    const body = await limitedJson(request);
    const {provider} = parseClick(body);
    if (rewardMode(provider.key) !== "click") return voteJson({code:"confirmation_required"},409);
    const web = configuredWebLedger();
    let result;
    if (web) {
      stage = "session";
      const owner = await requireAccountSession(request);
      const { accountId } = owner;
      stage = "ledger";
      result = await personalBalance(owner, withRewards(await web.credit(accountId, body), accountId));
      if (result.code === "credited" || result.code === "already_recorded") {
        const pilot = await pilotLink(web,accountId,provider);
        if (pilot) return voteJson({...result,pilot});
      }
    } else {
      stage = "database";
      result = withRewards(await saveDatabaseClick(request, body));
    }
    return voteJson(result, result.code === "cooldown" ? 409 : result.code === "queued" ? 202 : 200);
  } catch(error) {
    const failure = voteFailure(error);
    if (failure.status >= 500) {
      // Only aggregate operational signals. Never log tokens, account identifiers or request data.
      const kind = error instanceof Error ? error.constructor.name : "unknown";
      const reason = error instanceof Error && ["busy","invalid_ledger","not_ready"].includes(error.message)
        ? error.message : "unavailable";
      console.error("Vote Coins write failed", stage, kind, reason);
      // Only a valid site and a verified session can reach this response.
      // The directory remains usable, but there is no receipt or new timer.
      if (stage === "ledger" && reason !== "busy") return voteJson({ code: "credit_unavailable" }, 503);
    }
    return failure;
  }
}

async function saveDatabaseClick(request: Request, body: unknown) {
  const user = await authenticatedVoteUser(request, "click");
  return creditClick(voteDatabase("click"), user, body);
}
