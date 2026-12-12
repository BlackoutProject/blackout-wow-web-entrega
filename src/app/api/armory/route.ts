import { parseSearch, armoryFailure } from "@/lib/armory/protocol";
import { listArmory } from "@/lib/armory/service";
import { listSnapshot } from "@/lib/armory/snapshot";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const { search, page } = parseSearch(new URL(request.url).searchParams);
    const preview = await listSnapshot(search,page);
    return Response.json(preview || await listArmory(search, page), { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return armoryFailure(error); }
}
