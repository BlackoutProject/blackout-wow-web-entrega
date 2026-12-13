// Only bridge the two client screens. The address never goes in the new
// URL, persistent browser storage or a cookie. Reloading allows manual entry.
let handoff: { email: string; until: number } | null = null;
export function prepareRecovery(email: string) {
  handoff = { email: email.trim(), until: Date.now() + 60_000 };
}
export function takeRecoveryEmail() {
  const pending = handoff;
  handoff = null;
  return pending && pending.until > Date.now() ? pending.email : "";
}
