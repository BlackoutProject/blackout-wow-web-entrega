import type { BlpImage } from "@roboto_/wotlk-viewer-core";
import { bodyAtlasSize, refineSurface } from "./render-quality";

type Index = Record<string, [string, number, number]>;
const base = "/armory-v1/";
// Some weapon models include the start of the next TXAC chunk in the texture name.
const normalize = (file: string) => file.replaceAll("\\", "/").toLowerCase().replace(/\.blp\u00fftxac\s*$/, ".blp");
let manifest: Promise<Index> | undefined;
// A single outfit can use over 40 small packs. Bound decoded bytes rather
// than evicting common tables and face layers while the outfit is loading.
const byteLimit = 12 * 1024 * 1024;
let cacheBytes = 0;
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

// Some HD colour variants are referenced by CharSections but absent from
// the patches. Only substitute the tint, preserving race, sex, style and
// both halves of each face. An exact match always takes precedence.
const adjacentTints: Record<string, string> = {
  "draenei/male/facialhair02_15": "03",
  "draenei/male/facialhair02_18": "01",
  "draenei/male/facialhair04_17": "08",
  "bloodelf/male/bloodelfmaleface18_47": "33",
  "bloodelf/male/bloodelfmaleface18_45": "33",
  "bloodelf/female/bloodelffemaleface17_50": "22",
  "orc/female/orcfemaleface16_30": "19",
  "scourge/female/scourgefemalenakedpelvisskin00_24": "21",
};

async function entry(file: string, signal?: AbortSignal, onAlternateTint?: () => void) {
  signal?.throwIfAborted();
  manifest ??= download("index.json").then(response => response.json()).catch(error => {
    manifest = undefined;
    throw error;
  });
  const index = await manifest;
  signal?.throwIfAborted();
  const key = normalize(file);
  if (Object.hasOwn(index, key)) return index[key];
  if (key.startsWith("character/") && key.endsWith(".blp")) {
    const style = key.slice("character/".length, -4).replace(/lower|upper/, "");
    const tint = adjacentTints[style];
    const alternate = tint && index[key.slice(0, -6) + tint + ".blp"];
    if (alternate) {
      onAlternateTint?.();
      return alternate;
    }
  }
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
  if (bytes.byteLength && bytes.byteLength <= byteLimit) {
    for (const [key, pack] of cache) {
      if (cacheBytes + bytes.byteLength <= byteLimit) break;
      cache.delete(key);
      cacheBytes -= pack.byteLength;
    }
    cache.set(id, bytes);
    cacheBytes += bytes.byteLength;
  }
  return bytes;
}

function readPack(id: string) {
  const cached = cache.get(id);
  if (cached) {
    cache.delete(id);
    cache.set(id, cached);
    return cached;
  }
  if (!requests.has(id)) requests.set(id, unpack(id).finally(() => requests.delete(id)));
  return requests.get(id)!;
}

// Start just the selected body's pack in parallel with the viewer module.
// The normal model read joins the same request and may retry if it failed.
const raceFolders = ["", "human", "orc", "dwarf", "nightelf", "scourge", "tauren", "gnome", "troll", "", "bloodelf", "draenei"];
export async function warmBodyPack(race: number, gender: 0 | 1, signal?: AbortSignal) {
  const folder = raceFolders[race];
  if (!folder) return;
  const sex = gender === 1 ? "female" : "male";
  const location = await entry(`character/${folder}/${sex}/${folder}${sex}.m2`, signal);
  if (location) await readPack(location[0]);
}

export async function hasPreviewAsset(file: string, signal?: AbortSignal) {
  return !!await entry(file, signal);
}

// ItemDisplayInfo can describe an entire set. Check only the regions the
// viewer paints for this slot. An empty texture name is intentionally blank.
const paintRegions: Partial<Record<number, readonly number[]>> = {
  3: [0, 1, 3, 4], // shirt
  4: [0, 1, 3, 4], // chest
  8: [1],          // wrists
  9: [1, 2],       // gloves
  18: [3, 4],      // tabard
};

export async function hasEquipmentTextures(slot: number, textures: readonly string[], gender: 0 | 1,
  slots: readonly {folder: string}[], signal?: AbortSignal) {
  const layers = (paintRegions[slot] ?? []).filter(i => textures[i]);
  const available = await Promise.all(layers.map(async i => {
    const path = `item/texturecomponents/${slots[i].folder}/${textures[i]}_`;
    return await hasPreviewAsset(path + (gender ? "f" : "m") + ".blp", signal)
      || await hasPreviewAsset(path + "u.blp", signal);
  }));
  return available.every(Boolean);
}

// Share in-flight reads between icons and viewers, even if one of them unmounts.
// A missing texture variant is a local lookup, never a network round trip.
export async function readPreviewAsset(file: string, signal?: AbortSignal, onAlternateTint?: () => void) {
  const location = await entry(file, signal, onAlternateTint);
  if (!location) return null;
  const [id, offset, length] = location;
  const pack = await readPack(id);
  signal?.throwIfAborted();
  if (offset < 0 || length <= 0 || offset + length > pack.byteLength) throw new Error("invalid_preview_range");
  return pack.slice(offset, offset + length);
}

// The distribution uses WebP in place of raw BLP. The viewer expects top-down RGBA.
export async function decodePreviewTexture(bytes: ArrayBuffer, path = ""): Promise<BlpImage> {
  const image = await createImageBitmap(new Blob([bytes], { type: "image/webp" }));
  try {
    const { width, height } = bodyAtlasSize(path, image.width, image.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("texture_context_unavailable");
    if (width !== image.width) context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height);
    if (path.startsWith("character/") || path.startsWith("item/")) refineSurface(pixels.data, width, height);
    return { width, height, data: new Uint8Array(pixels.data.buffer) };
  } finally { image.close(); }
}
