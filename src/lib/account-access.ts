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

/** Only for /me/game-account. Neither status proves ownership of a game account. */
export function gameAccountProblem(status: number): "unlinked" | "unavailable" {
  return status === 404 || status === 409 ? "unlinked" : "unavailable";
}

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

// A small number of legacy portal usernames include a single final space.
// Only preserve it when the player supplies it and explicitly opts in.
export function hasLegacySpace(value: string) {
  return value.length > 1 && value === value.trim() + " ";
}

// Generated on the device. Support only needs the step, HTTP status and
// time to correlate an incident. Never include request or response content.
export function accessReference(step: "LOGIN" | "MAIL" | "RESET", status: number, now = new Date()) {
  const code = status === 0 ? "NET" : Number.isInteger(status) && status >= 100 && status <= 599 ? status : "APP";
  return `${step}-${code} · ${now.toISOString().slice(0, 19).replace("T", " ")} UTC`;
}

export function recoveryProblem(status: number, step: "MAIL" | "RESET") {
  if (status === 429) return "auth.login.rateLimited";
  if (status === 0) return "auth.login.offline";
  if (step === "RESET" && [400, 401, 403, 410, 422].includes(status)) return "auth.reset.invalid";
  return step === "MAIL" ? "auth.forgot.failed" : "auth.reset.failed";
}

// The portal also wraps BadCredentialsException in a 500 with a generic
// "Error interno" and a specific detail. Only interpret known login errors.
export function loginProblem({ status, message, detail }: {
  status: number; message: string; detail?: string;
}) {
  if (status === 429) return "rateLimited";
  if (status === 0) return "offline";
  if (status === 401) return "credentials";
  if (status === 500 || (status >= 400 && status < 429)) {
    const reason = (detail?.trim() || message.trim()).normalize("NFC");
    if (/^(bad credentials|credenciales inv[áa]lidas|credenciais inv[áa]lidas)\.?$/i.test(reason)) {
      return "credentials";
    }
  }
  return status >= 500 ? "serviceError" : "failed";
}

// Read the form on submission, including values filled by a password manager
// without emitting an input event. Preserve password case and spaces exactly.
export function loginFields(form: FormData) {
  const name = form.get("username"), password = form.get("password");
  if (typeof name !== "string") return null;
  const username = form.get("keepSpace") === "on" && hasLegacySpace(name) ? name : name.trim();
  return username && typeof password === "string" && password ? { username, password } : null;
}
