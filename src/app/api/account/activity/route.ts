import {requireAccountSession, AccountSessionError, accountAuthorization} from "@/lib/account-session";
import {includeEarlierVisits} from "@/lib/activity-visits";
import {withArmoryDatabase} from "@/lib/armory/database";
import {isActivityOwner,readActivity} from "@/lib/owner-activity";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function portalTotal(request:Request){
  const response=await fetch("https://api.blackout-wow.com/api/v1/admin/analytics/overview",{
    headers:{Authorization:accountAuthorization(request),Accept:"application/json"},
    cache:"no-store",redirect:"error",signal:AbortSignal.timeout(3500)
  });
  if(!response.ok)return;
  const {portalUsers}=await response.json();
  if(Number.isSafeInteger(portalUsers)&&portalUsers>=0)return portalUsers as number;
}

export async function GET(request:Request) {
  const headers = {"Cache-Control":"private, no-store", Vary:"Authorization","X-Content-Type-Options":"nosniff"};
  const fail = (status:number) => Response.json({code:status===503?"unavailable":"denied"},{status,headers});
  if (new URL(request.url).search) return fail(400);
  try {
    const identity = await requireAccountSession(request);
    if (!isActivityOwner(identity)) return fail(403);
    const activity = await withArmoryDatabase(db=>readActivity(db,identity));
    const [,web]=await Promise.all([
      includeEarlierVisits(activity).catch(()=>{activity.visitsIncomplete=true}),
      activity.current?portalTotal(request).catch(()=>undefined):undefined
    ]);
    if(activity.current && web!==undefined)activity.current.web=web;
    return Response.json(activity,{headers});
  } catch (error) {
    return fail(error instanceof AccountSessionError ? error.status : 503);
  }
}
