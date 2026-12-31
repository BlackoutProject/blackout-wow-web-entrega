import type { BlpImage } from "@roboto_/wotlk-viewer-core";

// Supersample on standard screens, keep native density on phones, and bound
// the cost of the multisampled color and depth buffers on large displays.
export function portraitPixelRatio(width: number, height: number, density: number, maxSide: number, still = false) {
  if (width <= 0 || height <= 0) return 1;
  return Math.min(
    still ? 3 : Math.max(2, density || 1), 3,
    Math.sqrt(2_100_000 / (width * height)),
    maxSide / Math.max(width, height),
  );
}

// Keep a small, per-character set of decoded layers for quick outfit changes.
// Only completed, immutable images enter the cache. Evict by bytes, not item count.
export class SurfaceCache {
  private readonly images = new Map<string, BlpImage>();
  private bytes = 0;
  constructor(private readonly maxBytes = 12 * 1024 * 1024) {}

  get(key: string) {
    const image = this.images.get(key);
    if (image) {
      this.images.delete(key);
      this.images.set(key, image);
    }
    return image;
  }

  set(key: string, image: BlpImage) {
    if (image.data.byteLength > this.maxBytes || !image.data.byteLength) return;
    const previous = this.images.get(key);
    if (previous) {
      this.bytes -= previous.data.byteLength;
      this.images.delete(key);
    }
    this.images.set(key, image);
    this.bytes += image.data.byteLength;
    for (const [name, surface] of this.images) {
      if (this.bytes <= this.maxBytes) break;
      this.images.delete(name);
      this.bytes -= surface.data.byteLength;
    }
  }
}

// CharacterBuilder uses the base skin dimensions for the whole atlas.
// A 256px-wide face or chest occupies half its width, even on a 128px skin.
export function bodyAtlasSize(path: string, width: number, height: number) {
  const isSkin = /^character\/([^/]+)\/(male|female)\/\1\2skin\d+_\d+\.blp$/i.test(path);
  if (isSkin && width === height && width < 512) return { width: 512, height: 512 };
  return { width, height };
}

// Small armor panels are stretched over the body atlas. Recover a little
// local contrast once at decode time, before the viewer builds its mipmaps.
// Ignore transparent boundaries so hair, cutouts and tabards stay clean.
export function refineSurface(pixels: Uint8ClampedArray, width: number, height: number) {
  if (width < 3 || height < 3 || width * height > 512 * 512) return;
  const luma = new Uint8Array(width * height);
  for (let i = 0; i < luma.length; i++) {
    const p = i * 4;
    luma[i] = (pixels[p] + 2 * pixels[p + 1] + pixels[p + 2]) >> 2;
  }
  for (let y = 1; y < height - 1; y++) {
    for (let i = y * width + 1; i < (y + 1) * width - 1; i++) {
      const p = 4 * i;
      if (pixels[p + 3] < 250 || pixels[p - 1] < 250 || pixels[p + 7] < 250 ||
          pixels[p - width * 4 + 3] < 250 || pixels[p + width * 4 + 3] < 250) continue;
      const detail = luma[i] - (luma[i - 1] + luma[i + 1] + luma[i - width] + luma[i + width]) * .25;
      const lift = Math.max(-12, Math.min(12, Math.round(detail * .55)));
      pixels[p] += lift;
      pixels[p + 1] += lift;
      pixels[p + 2] += lift;
    }
  }
}
