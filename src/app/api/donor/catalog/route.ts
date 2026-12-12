import { getDonorCatalog } from "@/lib/donor/service";
import { AccountSessionError, requireAccountSession } from "@/lib/account-session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Account-only showroom. This endpoint never creates orders or alters characters. */
export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store, private", "Vary": "Authorization", "X-Content-Type-Options": "nosniff" };
  try {
    await requireAccountSession(request);
    return Response.json(await getDonorCatalog(), { headers });
  } catch (error) {
    return Response.json({ code: error instanceof AccountSessionError ? error.code : "temporarily_unavailable" },
      { status: error instanceof AccountSessionError ? error.status : 503, headers });
  }
}
