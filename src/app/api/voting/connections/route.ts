import { requireAccountSession } from "@/lib/account-session";
import { isActivityOwner } from "@/lib/owner-activity";
import { limitedJson, voteFailure, voteJson } from "@/lib/voting/http";
import { VoteError } from "@/lib/voting/protocol";
import { requireSameOrigin } from "@/lib/voting/service";
import { configuredWebLedger } from "@/lib/voting/web-ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function owner(request: Request) {
  const identity = await requireAccountSession(request);
  if (!isActivityOwner(identity)) throw new VoteError("forbidden",403);
  const ledger = configuredWebLedger();
  if (!ledger) throw new VoteError("not_ready",503);
  return { ledger, identity };
}

export async function GET(request: Request) {
  try {
    const { ledger } = await owner(request);
    return voteJson(await ledger.connections());
  } catch (error) { return voteFailure(error); }
}

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const { ledger, identity } = await owner(request);
    return voteJson(await ledger.configure(identity.accountId, await limitedJson(request)));
  } catch (error) { return voteFailure(error); }
}
