import {requireAccountSession, AccountSessionError} from "@/lib/account-session";
import {withArmoryDatabase} from "@/lib/armory/database";
import {isActivityOwner,readActivity} from "@/lib/owner-activity";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request:Request) {
  const headers = {"Cache-Control":"private, no-store", Vary:"Authorization","X-Content-Type-Options":"nosniff"};
  const fail = (status:number) => Response.json({code:status===503?"unavailable":"denied"},{status,headers});
  if (new URL(request.url).search) return fail(400);
  try {
    const identity = await requireAccountSession(request);
    if (!isActivityOwner(identity)) return fail(403);
    const activity = await withArmoryDatabase(db=>readActivity(db,identity));
    // Do not wait for the legacy browser counter or the unrelated all-time
    // account endpoint. Neither can supply missing page views or daily signups.
    if (activity.current) return fail(503);
    return Response.json(activity,{headers});
  } catch (error) {
    return fail(error instanceof AccountSessionError ? error.status : 503);
  }
}
