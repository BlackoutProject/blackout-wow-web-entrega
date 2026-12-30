import { withRewards } from "@/lib/voting/confirmed";
import { after } from "next/server";
import { authenticatedVoteUser } from "@/lib/voting/service";
import { voteDatabase } from "@/lib/voting/database";
import { clickSummary } from "@/lib/voting/clicks";
import { voteFailure, voteJson } from "@/lib/voting/http";
import { requireAccountSession } from "@/lib/account-session";
import { configuredWebLedger } from "@/lib/voting/web-ledger";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const web = configuredWebLedger(after);
    if (web) {
      const {accountId} = await requireAccountSession(request);
      return voteJson(withRewards(await web.balance(accountId),accountId));
    }
    const user = await authenticatedVoteUser(request,"click");
    return voteJson(withRewards(await clickSummary(voteDatabase("click"),user)));
  }
  catch(error) { return voteFailure(error); }
}

/** Retired for all providers, including requests from older deployed clients. */
export function POST() {
  return voteJson({ code: "confirmation_required" },410);
}
