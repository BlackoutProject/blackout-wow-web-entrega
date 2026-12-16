import { requireAccountSession, AccountSessionError } from "@/lib/account-session";
import { readAccountStatus } from "@/lib/account-status";
import { withArmoryDatabase } from "@/lib/armory/database";
import { isActivityOwner } from "@/lib/owner-activity";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const headers = { "Cache-Control":"private, no-store", Vary:"Authorization", "X-Content-Type-Options":"nosniff" };
  if (new URL(request.url).search) return Response.json({code:"invalid_request"},{status:400,headers});
  try {
    const identity = await requireAccountSession(request);
    const result = await withArmoryDatabase(db => readAccountStatus(db,identity));
    return Response.json(isActivityOwner(identity) ? {...result, canViewActivity:true} : result,{headers});
  } catch (error) {
    if (error instanceof AccountSessionError) return Response.json({code:error.code},{status:error.status,headers});
    const code = (error as {code?:string})?.code;
    if (code === "ER_SP_DOES_NOT_EXIST" || code === "ER_PROCACCESS_DENIED_ERROR") {
      return Response.json({code:"not_ready"},{status:503,headers});
    }
    return Response.json({code:"temporarily_unavailable"},{status:503,headers});
  }
}
