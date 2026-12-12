import { authenticatedVoteUser, requireSameOrigin } from "@/lib/voting/service";
import { voteDatabase } from "@/lib/voting/database";
import { clickSummary, creditClick } from "@/lib/voting/clicks";
import { limitedJson, voteFailure, voteJson } from "@/lib/voting/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try { const user = await authenticatedVoteUser(request,"click"); return voteJson(await clickSummary(voteDatabase("click"),user)); }
  catch(error) { return voteFailure(error); }
}
export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const body = await limitedJson(request);
    const user = await authenticatedVoteUser(request,"click");
    const result = await creditClick(voteDatabase("click"),user,body);
    return voteJson(result, result.code === "cooldown" ? 409 : 200);
  } catch(error) { return voteFailure(error); }
}
