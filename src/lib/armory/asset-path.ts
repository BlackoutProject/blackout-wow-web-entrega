const roots = new Set(["character", "item", "spells", "particles", "creature", "interface", "textures", "dbfilesclient", "world"]);
export function assetKey(parts: string[]) {
  if (!parts.length || parts.some(p => !p || p === "." || p === ".." || /[\\/:\x00]/.test(p))) return null;
  const key = parts.join("/").toLowerCase();
  return roots.has(parts[0].toLowerCase()) && /\.(m2|mdx|skin|anim|blp|dbc)$/.test(key) ? key : null;
}
/** Fixed operator configuration, never a URL supplied by a visitor. */
export function externalAssetUrl(base: string, key: string) {
  const url = new URL(base);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) throw new Error("invalid_asset_origin");
  url.pathname = url.pathname.replace(/\/?$/, "/") + key.split("/").map(encodeURIComponent).join("/");
  return url.href;
}
