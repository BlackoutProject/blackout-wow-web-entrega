import { requireAccountSession } from "@/lib/account-session";
import { requireSameOrigin } from "@/lib/voting/service";
import { checkVote } from "@/lib/voting/confirmed";
import { voteDirectory } from "@/lib/voting/directory";
import { confirmedByApi } from "@/lib/voting/provider-checks";
import { pilotAccount } from "@/lib/voting/provider-settings";
import { configuredWebLedger } from "@/lib/voting/web-ledger";
import { personalBalance } from "@/lib/voting/token-mail";
import { limitedJson, voteFailure, voteJson } from "@/lib/voting/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request, context: { params: Promise<{ provider: string }> }) {
  try {
    requireSameOrigin(request);
    const { provider } = await context.params;
    const owner = await requireAccountSession(request);
    const { accountId } = owner;
    const body = await limitedJson(request);
    if (body && typeof body === "object" && "pilot" in body) {
      const site = voteDirectory.find(s => s.key === provider);
      if (!pilotAccount(accountId) || !site || typeof body.pilot !== "string" ||
          !/^\d{13}\.[a-f0-9]{36}$/.test(body.pilot) ||
          Math.abs(Date.now()-Number(body.pilot.slice(0,13))) > 3600000)
        return voteJson({code:"invalid_request"},400);
      const verified = !!await confirmedByApi(site,accountId,body.pilot,true);
      if (verified) console.info("Vote pilot confirmed",site.key);
      return voteJson({processed:0, verified});
    }
    const ledger = configuredWebLedger();
    if (!ledger) return voteJson({code:"not_ready"},503);
    const result = await checkVote(ledger,accountId,provider,body);
    if (!result) return voteJson({code:"awaiting_vote"},202);
    return voteJson(await personalBalance(owner,result), result.code === "cooldown" ? 409 : result.code === "queued" ? 202 : 200);
  } catch (error) { return voteFailure(error); }
}
