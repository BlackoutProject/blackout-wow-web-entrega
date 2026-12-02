import { creditVote, providerConfig } from "@/lib/voting/service";
import { VoteError, verifyGameTop, verifyPostback } from "@/lib/voting/protocol";
import { limitedJson, voteFailure, voteJson } from "@/lib/voting/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ provider: string }> };
export async function GET(request: Request, context: Context) {
  try {
    const { provider } = await context.params;
    const config = providerConfig(provider);
    if (config.mode !== "postback") throw new VoteError("invalid_method", 405);
    const proof = verifyPostback(config, new URL(request.url).searchParams);
    return voteJson(proof ? await creditVote(provider, proof) : { test: true, credited: false });
  } catch (error) { return voteFailure(error); }
}
export async function POST(request: Request, context: Context) {
  try {
    const { provider } = await context.params;
    const config = providerConfig(provider);
    if (config.mode !== "gametop") throw new VoteError("invalid_method", 405);
    const proof = verifyGameTop(config, await limitedJson(request), request.headers.get("idempotency-key"));
    return voteJson(proof ? await creditVote(provider, proof) : { test: true, credited: false });
  } catch (error) { return voteFailure(error); }
}
