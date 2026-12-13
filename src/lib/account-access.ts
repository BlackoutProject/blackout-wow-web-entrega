/** Validate only the identity returned by the account service. Never infer
 * ownership from the name typed at login, character names, or token claims. */
export function gameIdentity(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const { username, accountId } = value as { username?: unknown; accountId?: unknown };
  if (typeof username !== "string" || !username.trim() || username.length > 32 ||
      !(typeof accountId === "string" || (typeof accountId === "number" && Number.isSafeInteger(accountId))) ||
      !/^[1-9][0-9]{0,19}$/.test(String(accountId))) return null;
  return { username, accountId: String(accountId) };
}

export type AccountProblem = "unlinked" | "unavailable" | "session";

const destinations = new Set(["/cuenta", "/votar", "/cuenta/showroom", "/armeria/clasificaciones", "/dashboard/productos"]);

export function loginDestination(next: string | null) {
  if (!next || next.length > 512 || !next.startsWith("/") || next.startsWith("//") ||
      next.includes("\\") || /\s/.test(next)) return "/cuenta";
  const url = new URL(next, "https://blackout-wow.com");
  return destinations.has(url.pathname) ? url.pathname + url.search + url.hash : "/cuenta";
}

export function accessLink(page: "/recuperar" | "/restablecer" | "/login", next: string | null) {
  const target = loginDestination(next);
  return target === "/cuenta" ? page : page + "?next=" + encodeURIComponent(target);
}

// Read the form on submission, including values filled by a password manager
// without emitting an input event. Preserve password case and spaces exactly.
export function loginFields(form: FormData) {
  const name = form.get("username"), password = form.get("password");
  const username = typeof name === "string" ? name.trim() : "";
  return username && typeof password === "string" && password ? { username, password } : null;
}
