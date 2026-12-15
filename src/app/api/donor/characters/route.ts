import { AccountSessionError, accountAuthorization, requireAccountSession } from "@/lib/account-session";
import { withArmoryDatabase } from "@/lib/armory/database";
import { accountIdentities } from "@/lib/donor/roster";
import { readRoster } from "@/lib/donor/account-roster";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = { "Cache-Control": "private, no-store", Vary: "Authorization" };

async function serviceRoster(authorization: string) {
  const response = await fetch("https://api.blackout-wow.com/api/v1/me/characters", {
    headers: { Authorization: authorization, Accept: "application/json" },
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(4500),
  });
  return response.ok ? accountIdentities(await response.json()) : null;
}

export async function GET(request: Request) {
  try {
    const authorization = accountAuthorization(request);
    const [account, api] = await Promise.all([
      requireAccountSession(request), serviceRoster(authorization).catch(() => null),
    ]);
    const choices = await withArmoryDatabase(db => readRoster(db, account.accountId, api));
    return Response.json(choices, { headers });
  } catch (error) {
    const status = error instanceof AccountSessionError ? error.status : 503;
    return Response.json({ code: status === 401 ? "session_expired" : "roster_unavailable" }, { headers, status });
  }
}
