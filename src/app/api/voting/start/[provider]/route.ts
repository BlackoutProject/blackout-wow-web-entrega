import { authenticatedVoteUser, requireSameOrigin, startVote } from "@/lib/voting/service";
import { voteFailure, voteJson } from "@/lib/voting/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request, context: { params: Promise<{ provider: string }> }) {
  try {
    requireSameOrigin(request);
    const { provider } = await context.params;
    return voteJson(await startVote(await authenticatedVoteUser(request), provider));
  } catch (error) { return voteFailure(error); }
}
