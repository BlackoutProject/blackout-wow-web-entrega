import { fetchRealmStatus } from "@/lib/realm-public";
import { publicEnv } from "@/config/public-env";

export async function GET() {
  const realm = await fetchRealmStatus(publicEnv.apiUrl);
  return Response.json(realm || {code: "unavailable"}, {status: realm ? 200 : 503,
    headers: {"Cache-Control": realm ? "public, max-age=15, s-maxage=15" : "no-store"}});
}
