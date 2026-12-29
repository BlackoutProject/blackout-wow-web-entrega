import type { BlpImage } from "@roboto_/wotlk-viewer-core";

type Index = Record<string, [string, number, number]>;
const base = "/armory-v1/";
// Some weapon models include the start of the next TXAC chunk in the texture name.
const normalize = (file: string) => file.replaceAll("\\", "/").toLowerCase().replace(/\.blp\u00fftxac\s*$/, ".blp");
let manifest: Promise<Index> | undefined;
const cache = new Map<string, ArrayBuffer>();
const requests = new Map<string, Promise<ArrayBuffer>>();

async function download(path: string) {
  // Revalidate the manifest even for returning clients that cached it as immutable.
  const response = await fetch(base + path, {
    cache: path === "index.json" ? "no-cache" : "default", signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error("preview_asset_unavailable");
  return response;
}

async function entry(file: string, signal?: AbortSignal) {
  signal?.throwIfAborted();
  manifest ??= download("index.json").then(response => response.json()).catch(error => {
    manifest = undefined;
    throw error;
  });
  const index = await manifest;
  signal?.throwIfAborted();
  const key = normalize(file);
  if (Object.hasOwn(index, key)) return index[key];
  // The viewer checks the model-specific texture first and then asks for
  // the neutral variant. A few tabards ship with just one torso texture.
  if (/^item\/texturecomponents\/torso(?:upper|lower)texture\/tabard_[^/]+_u\.blp$/.test(key)) {
    const base = key.slice(0, -5);
    return index[base + "m.blp"] ?? index[base + "f.blp"];
  }
  return undefined;
}

async function unpack(id: string) {
  if (!/^[a-f0-9]{20}$/.test(id)) throw new Error("invalid_preview_pack");
  const response = await download(id + ".pack");
  if (!response.body) throw new Error("empty_preview_pack");
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  const bytes = await new Response(stream).arrayBuffer();
  cache.set(id, bytes);
  if (cache.size > 18) cache.delete(cache.keys().next().value!);
  return bytes;
}

export async function hasPreviewAsset(file: string, signal?: AbortSignal) {
  return !!await entry(file, signal);
}

// Shirts use the two arm and two torso layers. A valid display record can
// still refer to entirely absent artwork. Empty layers are intentionally blank.
export async function hasShirtTextures(textures: readonly string[], gender: 0 | 1,
  slots: readonly {folder: string}[], signal?: AbortSignal) {
  const layers = [0, 1, 3, 4].filter(i => textures[i]);
  const available = await Promise.all(layers.map(async i => {
    const path = `item/texturecomponents/${slots[i].folder}/${textures[i]}_`;
    return await hasPreviewAsset(path + (gender ? "f" : "m") + ".blp", signal)
      || await hasPreviewAsset(path + "u.blp", signal);
  }));
  return available.every(Boolean);
}

// Share in-flight reads between icons and viewers, even if one of them unmounts.
// A missing texture variant is a local lookup, never a network round trip.
export async function readPreviewAsset(file: string, signal?: AbortSignal) {
  const location = await entry(file, signal);
  if (!location) return null;
  const [id, offset, length] = location;
  let pack = cache.get(id);
  if (!pack) {
    if (!requests.has(id)) requests.set(id, unpack(id).finally(() => requests.delete(id)));
    pack = await requests.get(id)!;
    signal?.throwIfAborted();
  }
  if (offset < 0 || length <= 0 || offset + length > pack.byteLength) throw new Error("invalid_preview_range");
  return pack.slice(offset, offset + length);
}

// The distribution uses WebP in place of raw BLP. The viewer expects top-down RGBA.
export async function decodePreviewTexture(bytes: ArrayBuffer): Promise<BlpImage> {
  const image = await createImageBitmap(new Blob([bytes], { type: "image/webp" }));
  try {
    const { width, height } = image;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("texture_context_unavailable");
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, width, height);
    return { width, height, data: new Uint8Array(pixels.data.buffer) };
  } finally { image.close(); }
}
