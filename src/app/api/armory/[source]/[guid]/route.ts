import { parseGuid, parseSource, parseLanguage, armoryFailure, ArmoryError } from "@/lib/armory/protocol";
import { getArmoryProfile } from "@/lib/armory/service";
import { profileSnapshot } from "@/lib/armory/snapshot";
export const runtime = "nodejs";
export async function GET(request: Request, context: { params: Promise<{ source: string; guid: string }> }) {
  try {
    const params = new URL(request.url).searchParams;
    if ([...params.keys()].some(key => key !== "lang") || params.getAll("lang").length > 1) throw new ArmoryError("invalid_request", 400);
    const route = await context.params;
    const source = parseSource(route.source), guid = parseGuid(route.guid), language = parseLanguage(params.get("lang"));
    const preview = await profileSnapshot(source,guid,language);
    const profile = preview === undefined ? await getArmoryProfile(source,guid,language) : preview;
    if (!profile) throw new ArmoryError("not_found", 404);
    return Response.json(profile, { headers: { "Cache-Control": profile.snapshot ? "no-store" : "public, max-age=0, s-maxage=30, must-revalidate" } });
  } catch (error) { return armoryFailure(error); }
}
