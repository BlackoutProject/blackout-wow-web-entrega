import type { RowDataPacket } from "mysql2/promise";
import { AccountSessionError, accountAuthorization } from "@/lib/account-session";
import { withArmoryDatabase } from "@/lib/armory/database";
import { accountIdentities, currentChoices } from "@/lib/donor/roster";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = { "Cache-Control": "private, no-store", Vary: "Authorization" };
type CharacterRow = RowDataPacket & { source: string; guid: number; name: string; level: number };

export async function GET(request: Request) {
  try {
    // The account API authenticates this request. Never accept a client-supplied account or roster.
    const response = await fetch("https://api.blackout-wow.com/api/v1/me/characters", {
      headers: { Authorization: accountAuthorization(request), Accept: "application/json" },
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000),
    });
    if (response.status === 401 || response.status === 403) throw new AccountSessionError("session_expired", 401);
    if (!response.ok) throw new Error("roster_unavailable");
    const identities = accountIdentities(await response.json());
    if (!identities.size) return Response.json([], { headers });
    const choices = await withArmoryDatabase(async db => {
      const [rows] = await db.query<CharacterRow[]>({
        sql: "SELECT source,guid,name,level FROM characters_public WHERE source='new' AND guid IN (?) ORDER BY guid",
        timeout: 5000,
      }, [[...identities.keys()]]);
      return currentChoices(identities, rows);
    });
    return Response.json(choices, { headers });
  } catch (error) {
    const status = error instanceof AccountSessionError ? error.status : 503;
    return Response.json({ code: status === 401 ? "session_expired" : "roster_unavailable" }, { headers, status });
  }
}
