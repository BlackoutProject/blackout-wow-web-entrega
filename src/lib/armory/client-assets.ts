import { readPreviewAsset } from "./preview-assets";

const displayInfoUrl = "/api/armory/assets/dbfilesclient/itemdisplayinfo.dbc";

/** One shared read for icons and the model. The 17 MB table is immutable to consumers. */
export function createDisplayInfoReader(fetcher: typeof fetch = fetch) {
  let pending: Promise<ArrayBuffer> | undefined;
  async function download(cache: RequestCache) {
    const response = await fetcher(displayInfoUrl, { cache, signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error("display_info_unavailable");
    return response.arrayBuffer();
  }
  return async (signal?: AbortSignal): Promise<ArrayBuffer> => {
    signal?.throwIfAborted();
    pending ??= download("default").catch(error => {
      // A damaged browser-cache entry must not make the entire wardrobe unusable.
      if (error instanceof TypeError) return download("no-store");
      throw error;
    }).catch(error => { pending = undefined; throw error; });
    const bytes = await pending;
    signal?.throwIfAborted();
    return bytes;
  };
}

export const readDisplayInfo = createDisplayInfoReader(async () => {
  const table = await readPreviewAsset("dbfilesclient/itemdisplayinfo.dbc");
  return table ? new Response(table) : new Response(null, { status: 404 });
});
