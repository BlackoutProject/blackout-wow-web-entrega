import { readDonorPreview } from "@/lib/donor/preview";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const catalog = await readDonorPreview();
    return catalog ? Response.json(catalog, { headers: { "Cache-Control": "no-store" } }) : new Response(null, { status: 404 });
  } catch { return Response.json({ code: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
