import { creditVote, providerConfig } from "@/lib/voting/service";
import { VoteError, verifyGTopBatch, verifyGameTop, verifyGTop100, verifyIndex, verifyX100, verifyTopServer, verifyPostback } from "@/lib/voting/protocol";
import { limitedForm, limitedJson, voteFailure, voteJson } from "@/lib/voting/http";
import { configuredWebLedger } from "@/lib/voting/web-ledger";
import { voteDirectory } from "@/lib/voting/directory";
import type { VerifiedVote } from "@/lib/voting/types";

async function connection(provider: string) {
  const web = configuredWebLedger();
  return web ? web.callbackConfig(provider) : providerConfig(provider);
}

async function applyProof(provider: string, proof: VerifiedVote | null, generation?: string) {
  if (!proof) return voteJson({ credited: false });
  const site = voteDirectory.find(s => s.key === provider);
  if (!site || site.key === "gamestop200") throw new VoteError("invalid_vote");
  const web = configuredWebLedger();
  return voteJson(web ? await web.confirm(site.key, proof, generation) : await creditVote(provider, proof));
}
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ provider: string }> };
export async function GET(request: Request, context: Context) {
  try {
    const { provider } = await context.params;
    const config = await connection(provider);
    const params = new URL(request.url).searchParams;
    if (config.mode === "psi") return await applyProof(provider, verifyIndex(config, params, request.headers.get("authorization")), config.generation);
    if (config.mode === "x100top") return await applyProof(provider, verifyX100(config, params));
    if (config.mode !== "postback") throw new VoteError("invalid_method", 405);
    const proof = verifyPostback(config, params);
    return await applyProof(provider, proof, config.generation);
  } catch (error) { return voteFailure(error); }
}
export async function POST(request: Request, context: Context) {
  try {
    const { provider } = await context.params;
    const config = await connection(provider);
    if (config.mode === "topserver") return await applyProof(provider, verifyTopServer(config, new URL(request.url).searchParams), config.generation);
    if (config.mode === "gtop100") {
      if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
        return await applyProof(provider, verifyGTop100(config, await limitedForm(request)), config.generation);
      const votes = verifyGTopBatch(config, await limitedJson(request, 65536));
      let credited = 0;
      for (const proof of votes) {
        try {
          const result = await applyProof(provider, proof, config.generation);
          if ((await result.json()).credited === true) credited++;
        } catch (error) {
          // A vote cast without a Blackout session must not block other players.
          // Let storage errors trigger a retry of the idempotent batch.
          if (!(error instanceof VoteError) || !["expired_vote","unknown_vote","duplicate_vote","cooldown","conflicting_vote"].includes(error.code)) throw error;
        }
      }
      return voteJson({ credited: credited > 0, count: credited });
    }
    if (config.mode !== "gametop") throw new VoteError("invalid_method", 405);
    const proof = verifyGameTop(config, await limitedJson(request), request.headers.get("idempotency-key"));
    return await applyProof(provider, proof, config.generation);
  } catch (error) { return voteFailure(error); }
}
