import { creditVote, providerConfig } from "@/lib/voting/service";
import { VoteError, verifyGameTop, verifyGTop100, verifyIndex, verifyX100, verifyTopServer, verifyPostback } from "@/lib/voting/protocol";
import { limitedForm, limitedJson, voteFailure, voteJson } from "@/lib/voting/http";
import { configuredWebLedger } from "@/lib/voting/web-ledger";
import { voteDirectory } from "@/lib/voting/directory";
import type { VerifiedVote } from "@/lib/voting/types";

async function applyProof(provider: string, proof: VerifiedVote | null) {
  if (!proof) return voteJson({ credited: false });
  const site = voteDirectory.find(s => s.key === provider);
  if (!site || site.key === "gamestop200") throw new VoteError("invalid_vote");
  const web = configuredWebLedger();
  return voteJson(web ? await web.confirm(site.key, proof) : await creditVote(provider, proof));
}
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ provider: string }> };
export async function GET(request: Request, context: Context) {
  try {
    const { provider } = await context.params;
    const config = providerConfig(provider);
    const params = new URL(request.url).searchParams;
    if (config.mode === "psi") return await applyProof(provider, verifyIndex(config, params, request.headers.get("authorization")));
    if (config.mode === "x100top") return await applyProof(provider, verifyX100(config, params));
    if (config.mode !== "postback") throw new VoteError("invalid_method", 405);
    const proof = verifyPostback(config, params);
    return await applyProof(provider, proof);
  } catch (error) { return voteFailure(error); }
}
export async function POST(request: Request, context: Context) {
  try {
    const { provider } = await context.params;
    const config = providerConfig(provider);
    if (config.mode === "topserver") return await applyProof(provider, verifyTopServer(config, new URL(request.url).searchParams));
    if (config.mode === "gtop100") return await applyProof(provider, verifyGTop100(config, await limitedForm(request)));
    if (config.mode !== "gametop") throw new VoteError("invalid_method", 405);
    const proof = verifyGameTop(config, await limitedJson(request), request.headers.get("idempotency-key"));
    return await applyProof(provider, proof);
  } catch (error) { return voteFailure(error); }
}
