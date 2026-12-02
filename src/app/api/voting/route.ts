import { authenticatedVoteUser, voteSummary } from "@/lib/voting/service";
import { voteFailure, voteJson } from "@/lib/voting/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try { return voteJson(await voteSummary(await authenticatedVoteUser(request))); }
  catch (error) { return voteFailure(error); }
}
