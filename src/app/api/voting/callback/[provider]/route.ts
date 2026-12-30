import { configuredWebLedger } from "@/lib/voting/web-ledger";
import { confirmedCallbacks } from "@/lib/voting/verified-callbacks";
import { receiptId } from "@/lib/voting/confirmed";
import { liveProvider } from "@/lib/voting/provider-settings";
import { voteFailure, voteJson } from "@/lib/voting/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function receive(request: Request, context: { params: Promise<{ provider: string }> }) {
  try {
    const { provider } = await context.params;
    const ledger = configuredWebLedger();
    const proofs = await confirmedCallbacks(request,provider,ledger ?? undefined);
    if (!proofs.length) return voteJson({processed:0});
    if (!liveProvider(provider)) {
      console.info("Vote pilot confirmed",provider);
      return voteJson({processed:0, verified:true});
    }
    if (!ledger) return voteJson({code:"not_ready"},503);
    for (const {account,token} of proofs) {
      await ledger.credit(account,{provider,requestId:receiptId(provider,token)});
    }
    return voteJson({processed:proofs.length});
  } catch (error) { return voteFailure(error); }
}
export { receive as POST, receive as GET };
