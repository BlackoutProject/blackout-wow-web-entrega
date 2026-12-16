import { AccountSessionError, requireAccountSession } from "@/lib/account-session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Same-origin recovery for browsers unable to reach the account service directly. */
export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store", Vary: "Authorization" };
  try {
    await requireAccountSession(request);
    return new Response(null, { status: 204, headers });
  } catch (error) {
    return new Response(null, { status: error instanceof AccountSessionError ? error.status : 503, headers });
  }
}
