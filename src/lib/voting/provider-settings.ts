import "server-only";

// Credentials, a private trial, and publishing a requirement are separate steps.
// A missing setting never blocks the normal reward path.
export function liveProvider(key: string) {
  return (process.env.BLACKOUT_VOTE_LIVE ?? "").split(",").some(site => site.trim() === key);
}

export function pilotAccount(account: string) {
  return /^[1-9]\d{0,9}$/.test(account) && process.env.BLACKOUT_VOTE_PILOT_ACCOUNT === account;
}

// In the existing private pilot, a signed notification observes a vote after
// the normal reward. Switching public rewards to the callback is opt-in.
export function signedTopRealms() {
  const mode = process.env.BLACKOUT_TOPREALMS_SIGNED;
  return mode === "1" || (mode === undefined && !liveProvider("toprealms") &&
    pilotAccount(process.env.BLACKOUT_VOTE_PILOT_ACCOUNT ?? ""));
}

export function siteSecret(key: string) {
  try {
    const keys = JSON.parse(process.env.BLACKOUT_VOTE_KEYS || "{}");
    const value = keys && Object.hasOwn(keys,key) ? keys[key] : undefined;
    if (typeof value === "string" && value.length >= 24 && value.length <= 512 &&
        value.trim() === value && value !== process.env.BLACKOUT_VOTE_INTENT_KEY &&
        Object.values(keys).filter(other => other === value).length === 1) return value;
  } catch { /* Missing or malformed optional settings keep the current reward. */ }
  return undefined;
}
