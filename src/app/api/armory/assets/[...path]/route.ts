import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { assetKey, externalAssetUrl } from "@/lib/armory/asset-path";

export const runtime = "nodejs";
async function serve(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await context.params;
  const key = assetKey(parts);
  if (!key) return new Response(null, { status: 404 });
  // Large model/DBC files bypass function response limits and use the asset host's cache.
  const assetBase = process.env.ARMORY_ASSET_BASE_URL;
  if (assetBase) {
    try { return new Response(null, { status: 307, headers: { Location: externalAssetUrl(assetBase, key), "Cache-Control": "public, max-age=300" } }); }
    catch { return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } }); }
  }
  const isDev = process.env.NODE_ENV === "development";
  const directory = process.env.ARMORY_ASSET_DIRECTORY || (isDev ? path.join(process.cwd(), ".qa", "armory-assets") : "");
  if (!directory) return new Response(null, { status: 404 });
  const headers = { "Content-Type": "application/octet-stream", "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=3600" };
  try {
    const file = path.join(directory, ...key.split("/"));
    if (request.method === "HEAD") {
      const info = await stat(file);
      if (!info.isFile()) return new Response(null, { status: 404 });
      return new Response(null, { headers: { ...headers, "Content-Length": String(info.size) } });
    }
    const bytes = await readFile(file);
    return new Response(new Uint8Array(bytes), { headers: { ...headers, "Content-Length": String(bytes.length) } });
  } catch {
    // The local reader is fixed to loopback and never enabled in production.
    if (isDev && process.env.ARMORY_LOCAL_CLIENT === "true") {
      try {
        const response = await fetch(`http://127.0.0.1:4192/${key.split("/").map(encodeURIComponent).join("/")}`, { method: request.method, signal: AbortSignal.timeout(15000), cache: "no-store" });
        return new Response(request.method === "HEAD" || response.status === 204 ? null : await response.arrayBuffer(), { status: response.status, headers: response.status === 200 ? headers : { ...headers, "Cache-Control": "no-store" } });
      } catch { return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } }); }
    }
    return new Response(null, { status: request.method === "HEAD" ? 204 : 404, headers: { "Cache-Control": "no-store" } });
  }
}
export const GET = serve;
export const HEAD = serve;
