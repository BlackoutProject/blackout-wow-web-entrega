import { after } from "next/server";
import { authenticatedVoteUser, requireSameOrigin } from "@/lib/voting/service";
import { voteDatabase } from "@/lib/voting/database";
import { clickSummary, creditClick, parseClick } from "@/lib/voting/clicks";
import { limitedJson, voteFailure, voteJson } from "@/lib/voting/http";
import { requireAccountSession } from "@/lib/account-session";
import { configuredWebLedger } from "@/lib/voting/web-ledger";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const web = configuredWebLedger(after);
    if (web) return voteJson(await web.balance((await requireAccountSession(request)).accountId));
    const user = await authenticatedVoteUser(request,"click");
    return voteJson(await clickSummary(voteDatabase("click"),user));
  }
  catch(error) { return voteFailure(error); }
}
export async function POST(request: Request) {
  let stage = "request";
  try {
    requireSameOrigin(request);
    const body = await limitedJson(request);
    const web = configuredWebLedger();
    let result;
    if (web) {
      stage = "session";
      const { accountId } = await requireAccountSession(request);
      parseClick(body);
      stage = "ledger";
      result = await web.credit(accountId, body);
    } else {
      stage = "database";
      result = await saveDatabaseClick(request, body);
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
