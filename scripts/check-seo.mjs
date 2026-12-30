// Run against a local build or the public domain: node scripts/check-seo.mjs <origin>
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const base = new URL(process.argv[2] || "http://127.0.0.1:3000").origin;
const site = "https://blackout-wow.com";
const routes = ["/", "/servidor", "/como-conectarme", "/armeria", "/armeria/clasificaciones", "/registro", "/guia", "/terminos-y-condiciones"];
const languages = { es: "es", en: "en", pt: "pt-BR", it: "it", ru: "ru", fr: "fr", de: "de" };
const canonical = (path, code) => new URL(path + (code === "es" ? "" : "?lang=" + code), site).href;
async function get(path, headers = {}) {
  const response = await fetch(base + path, { headers, redirect: "manual", signal: AbortSignal.timeout(35000) });
  assert.equal(response.status, 200, path + " HTTP " + response.status);
  assert.doesNotMatch(response.headers.get("x-robots-tag") || "", /noindex/i, path);
  assert.doesNotMatch(response.headers.get("set-cookie") || "", /(?:^|, )lang=/, "Prefetch changed language");
  return response;
}
const xml = await (await get("/sitemap.xml")).text();
const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => new URL(match[1]).href);
const expected = routes.flatMap(route => Object.keys(languages).map(code => canonical(route, code)));
assert.deepEqual(urls.sort(), expected.sort(), "Missing, duplicate or private URLs");
const robots = await (await get("/robots.txt")).text();
assert.ok(robots.includes("Sitemap: " + site + "/sitemap.xml"));
const images = new Set();
const titles = new Set();
function tags(html, regex) {
  return [...html.matchAll(regex)].map(match => Object.fromEntries([...match[0].matchAll(/([\w:-]+)="([^"]*)"/g)]
    .map(attr => [attr[1].toLowerCase(), attr[2].replaceAll("&amp;", "&")])));
}
async function inspect(url) {
  const { pathname, search, searchParams } = new URL(url);
  const code = searchParams.get("lang") || "es";
  const request = await get(pathname + search);
  const html = await request.text();
  assert.ok(html.includes('<html lang="' + languages[code] + '"'), "Wrong document language " + url);
  const links = tags(html, /<link\b[^>]+>/gi);
  assert.ok(links.some(link => link.rel === "icon" && link.sizes === "192x192" &&
    new URL(link.href, site).pathname === "/brand/blackout-192.png"), url + " original Blackout crest");
  assert.ok(links.some(link => link.rel === "apple-touch-icon" &&
    new URL(link.href, site).pathname === "/brand/blackout-180.png"), url + " Apple icon");
  const metas = tags(html, /<meta\b[^>]+>/gi);
  const meta = name => metas.find(tag => (tag.name || tag.property) === name)?.content || "";
  const title = html.match(/<title>(.+?)<\/title>/)?.[1]?.replaceAll("&amp;", "&");
  assert.ok(title?.includes("Blackout-WoW"), url + " title");
  assert.ok(!titles.has(code + title), "Duplicate " + title);
  titles.add(code + title);
  assert.ok(meta("description").length >= 35, url + " description");
  assert.match(meta("robots"), /^index,\s*follow/, url);
  assert.match(meta("googlebot"), /max-image-preview:large/, url);
  assert.deepEqual(links.filter(tag => tag.rel === "canonical").map(tag => new URL(tag.href).href), [url]);
  const alternates = links.filter(tag => tag.rel === "alternate" && tag.hreflang);
  assert.equal(alternates.length, 8, "Missing alternate " + url);
  for (const [key, name] of Object.entries({ ...languages, default: "x-default" })) {
    const href = alternates.find(tag => tag.hreflang === name)?.href;
    assert.ok(href, "Missing " + name + " " + url);
    assert.equal(new URL(href).href, canonical(pathname, key === "default" ? "es" : key));
  }
  assert.equal(new URL(meta("og:url")).href, url);
  assert.equal(meta("og:title"), title);
  assert.equal(meta("og:description"), meta("description"));
  assert.equal(meta("og:image:width"), "1200");
  assert.equal(meta("og:image:height"), "630");
  assert.equal(meta("twitter:card"), "summary_large_image");
  assert.equal(meta("og:image"), meta("twitter:image"));
  assert.ok(meta("og:image").startsWith(site + "/brand/"));
  images.add(meta("og:image"));
  const schemas = [...html.matchAll(/<script type="application\/ld\+json">(.+?)<\/script>/gs)].map(m => JSON.parse(m[1]));
  assert.equal(schemas.length, 1, url + " schema");
  const [schema] = schemas;
  if (pathname === "/") {
    assert.match(title, /255/);
    assert.match(title, /WotLK 3\.3\.5a/);
    assert.equal(schema["@type"], "WebSite");
    assert.equal(schema.description, meta("description"));
    assert.equal(schema.publisher.sameAs.length, 4);
    assert.equal(schema.publisher.logo.url, site + "/brand/blackout-512.png");
    assert.match(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "").split("<body").pop(), /WotLK 3\.3\.5a/);
  } else {
    assert.equal(schema["@type"], "BreadcrumbList");
    assert.equal(schema.itemListElement.at(-1).item, url);
    assert.equal(schema.itemListElement[0].item, canonical("/", code));
  }
}
for (let i = 0; i < urls.length; i += 2) await Promise.all(urls.slice(i, i + 2).map(inspect));
for (const path of ["/login", "/cuenta", "/votar", "/cuenta/showroom"]) {
  const html = await (await get(path)).text();
  assert.ok(html.includes('name="robots" content="noindex'), path + " must be private");
  assert.doesNotMatch(html, /hreflang=/i);
}
for (const [path, lang, cookie] of [
  ["/?lang=en&utm_source=sample", "en", "es"],
  ["/?lang=es", "es", "en"],
  ["/?lang=bad", "fr", "fr"],
  ["/?lang=pt", "pt", "de"],
]) {
  const html = await (await get(path, { cookie: "lang=" + cookie })).text();
  assert.ok(html.includes('<html lang="' + languages[lang] + '"'), path);
  const link = tags(html, /<link\b[^>]+>/gi).find(tag => tag.rel === "canonical");
  assert.equal(new URL(link.href).href, canonical("/", lang));
}
for (const path of ["/favicon.ico", "/brand/blackout-192.png", "/brand/blackout-180.png", "/brand/blackout-512.png", "/brand/blackout-mark-192.png", ...[...images].map(url => new URL(url).pathname)]) {
  const response = await get(path);
  assert.match(response.headers.get("content-type"), /^image\//);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.ok(bytes.byteLength > 1024);
  // Cached links to the old icon must also return the original crest.
  if (path === "/favicon.ico" || path.endsWith(".png")) {
    const asset = path === "/favicon.ico" ? "src/app/favicon.ico" : "public" + path.replace("blackout-mark-", "blackout-");
    assert.ok(bytes.equals(await readFile(new URL("../" + asset, import.meta.url))), path + " logo mismatch");
  }
}
console.log("PASS:", urls.length, "URLs, canonical, hreflang, schema, previews, languages and private pages");
