import { parseSearch, armoryFailure } from "@/lib/armory/protocol";
import { listArmory } from "@/lib/armory/service";
import { listSnapshot } from "@/lib/armory/snapshot";
export const runtime = "nodejs";
export async function GET(request: Request) {
  try {
    const { search, page } = parseSearch(new URL(request.url).searchParams);
    const preview = await listSnapshot(search,page);
    return Response.json(preview || await listArmory(search, page), { headers: { "Cache-Control": preview ? "no-store" : "public, max-age=0, s-maxage=30, must-revalidate" } });
  } catch (error) { return armoryFailure(error); }
}
