import {withArmoryDatabase} from "@/lib/armory/database";
import {countDuringSetup,pendingSetup} from "@/lib/activity-visits";

export const runtime = "nodejs";
const hosts = new Set(["https://blackout-wow.com","https://www.blackout-wow.com"]);
const noStore = {"Cache-Control":"no-store"};

// This counter accepts no payload, identifiers, path, date or quantity.
export async function POST(request:Request) {
  const url = new URL(request.url);
  const h=request.headers;
  const page=h.get("x-page-view");
  const daily=h.get("x-daily-visit");
  if (!hosts.has(url.origin) || h.get("origin") !== url.origin || url.search ||
      h.get("sec-fetch-site") !== "same-origin" || (page!==null && page!=="1") ||
      (daily!=="1" && !(page==="1" && daily==="0")) ||
      Number(h.get("content-length")) !== 0 || h.has("transfer-encoding") || h.has("authorization") ||
      h.get("dnt")==="1" || h.get("sec-gpc")==="1" ||
      /bot\b|crawler|spider|headless|preview/i.test(h.get("user-agent") || ""))
    return new Response(null,{status:403,headers:noStore});
  try {
    try {
      await withArmoryDatabase(db=>page
        ? db.execute("CALL blackout_armory.record_page_view(?)",[daily==="1"?1:0])
        : db.query("CALL blackout_armory.record_daily_visit()"));
    } catch (error) {
      // Only a missing procedure is safe to retry elsewhere. A timeout may already have counted.
      if(daily!=="1" || !pendingSetup(error))throw error;
      await countDuringSetup();
    }
    return new Response(null,{status:204,headers:noStore});
  } catch {
    return new Response(null,{status:503,headers:noStore});
  }
}
