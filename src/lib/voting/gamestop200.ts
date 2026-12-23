import "server-only";
import { isIP } from "node:net";
import { digest, VoteError } from "./protocol";
import type { VerifiedVote } from "./types";

// Only the edge supplies the address. No browser-submitted identity or IP.
export function voterNetwork(request: Request) {
  if (process.env.VERCEL_ENV !== "production") return undefined;
  const ip = request.headers.get("x-vercel-forwarded-for")?.trim();
  return ip && isIP(ip) ? networkKey(ip) : undefined;
}

function networkKey(ip: string) {
  const canonical = isIP(ip) === 6 ? new URL("https://[" + ip + "]").hostname : ip;
  return digest("gamestop200:937:" + canonical).toString("hex");
}

type Attempt = { token: string; created: number; network?: string };
export async function gamesTopProof(attempt: Attempt, now: number): Promise<VerifiedVote | null> {
  // Read only the public recent votes for our listing. Never put a player's IP
  // in an outbound URL, send it to the browser or store the directory response.
  const response = await fetch("https://www.gamestop200.com/api/get_votes/937/100", {
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new VoteError("temporarily_unavailable", 503);
  const rows: unknown = await response.json();
  if (!Array.isArray(rows) || rows.length > 100) throw new VoteError("temporarily_unavailable", 503);
  for (const row of rows) {
    if (String(row?.id_site) !== "937" || typeof row.ip_address !== "string" || !isIP(row.ip_address) ||
      networkKey(row.ip_address) !== attempt.network || typeof row.date !== "string" ||
      !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(row.date)) continue;
    // GamesTop200 reports whole seconds in São Paulo (UTC−03).
    const at = Date.parse(row.date.replace(" ", "T") + "-03:00");
    if (!Number.isFinite(at) || at <= attempt.created || at > now) continue;
    return { token: attempt.token, eventId: attempt.network + ":" + at, votedAt: new Date(at) };
  }
  return null;
}
