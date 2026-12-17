// Only send known page names. Never include player names, search terms,
// password reset links, purchase callbacks or any account identifiers.
const routes = new Set([
  "/", "/servidor", "/armeria", "/armeria/clasificaciones", "/como-conectarme",
  "/terminos-y-condiciones", "/registro", "/login", "/cuenta", "/votar", "/cuenta/showroom"
]);

export function publicPage(input:string) {
  try {
    const {origin,pathname} = new URL(input);
    if (origin !== "https://blackout-wow.com" && origin !== "https://www.blackout-wow.com") return null;
    const path = pathname.replace(/\/$/,"") || "/";
    if (routes.has(path)) return origin+path;
    if (/^\/armeria\/personaje\/(?:new|original)\/\d+$/.test(path)) return origin+"/armeria/personaje";
  } catch { /* Ignore malformed URLs. */ }
  return null;
}
