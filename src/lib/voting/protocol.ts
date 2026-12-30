import { createHash, timingSafeEqual } from "node:crypto";
import type { VerifiedVote, VoteProviderConfig } from "./types";

export class VoteError extends Error {
  constructor(public readonly code: string, public readonly status = 400) { super(code); }
}

export function digest(value: string) { return createHash("sha256").update(value).digest(); }
export function equalSecret(value: unknown, expected: string) {
  return typeof value === "string" && value.length <= 512 && expected.length >= 24 &&
    timingSafeEqual(digest(value), digest(expected));
}

export function trackingToken(value: unknown): string {
  if (typeof value !== "string" || !/^(?:[A-Za-z0-9_-]{24}|[a-fA-F0-9]{72})$/.test(value)) throw new VoteError("invalid_vote");
  return value;
}

export function parseProviderConfig(raw: string | undefined): Record<string, VoteProviderConfig> {
  if (!raw) return Object.create(null) as Record<string, VoteProviderConfig>;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new VoteError("not_ready", 503); }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new VoteError("not_ready", 503);
  const allowed: Record<string, { hosts: string[]; mode: VoteProviderConfig["mode"]; cooldown: number }> = {
    gametop: { hosts: ["gametop.gg"], mode: "gametop", cooldown: 43200 },
    topg: { hosts: ["topg.org", "www.topg.org"], mode: "postback", cooldown: 21600 },
  };
  const configs: Record<string, VoteProviderConfig> = Object.create(null);
  for (const [key, value] of Object.entries(parsed)) {
    const known = Object.hasOwn(allowed, key) ? allowed[key] : undefined;
    if (!known || !value || typeof value !== "object" || Array.isArray(value)) throw new VoteError("not_ready", 503);
    const v = value as Record<string, unknown>;
    if (typeof v.voteUrl !== "string" || typeof v.secret !== "string" || v.secret.length < 24 || v.secret.length > 512 ||
      v.voteUrl.split("{token}").length !== 2) throw new VoteError("not_ready", 503);
    let url: URL;
    try { url = new URL(v.voteUrl.replace("{token}", "test")); } catch { throw new VoteError("not_ready", 503); }
    if (url.protocol !== "https:" || !known.hosts.includes(url.hostname) || url.username || url.password || url.port || url.hash)
      throw new VoteError("not_ready", 503);
    if (key === "gametop" && !/^[1-9][0-9]*$/.test(String(v.serverId ?? ""))) throw new VoteError("not_ready", 503);
    configs[key] = { key, mode: known.mode, voteUrl: v.voteUrl, secret: v.secret,
      serverId: v.serverId ? String(v.serverId) : undefined, minimumCooldown: known.cooldown };
  }
  return configs;
}

export function voteLink(config: VoteProviderConfig, token: string) {
  return config.voteUrl.replace("{token}", encodeURIComponent(trackingToken(token)));
}

export function verifyGameTop(config: VoteProviderConfig, body: unknown, eventId: string | null, now = Date.now()): VerifiedVote | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new VoteError("invalid_vote");
  const b = body as Record<string, unknown>;
  if (!equalSecret(b.secret, config.secret)) throw new VoteError("invalid_confirmation", 403);
  if (String(b.server_id) !== config.serverId || b.event !== "vote") throw new VoteError("invalid_vote");
  if (b.test === true) return null;
  if (b.test !== undefined && b.test !== false) throw new VoteError("invalid_vote");
  if (!eventId || !/^[A-Za-z0-9._:-]{1,200}$/.test(eventId)) throw new VoteError("invalid_vote");
  if (typeof b.timestamp !== "string" || !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(b.timestamp))
    throw new VoteError("invalid_vote");
  const time = Date.parse(b.timestamp);
  if (!Number.isFinite(time) || time > now + 120000 || time < now - 86400000) throw new VoteError("expired_vote", 410);
  return { token: trackingToken(b.username), eventId, votedAt: new Date(time) };
}

export function verifyPostback(config: VoteProviderConfig, params: URLSearchParams): VerifiedVote | null {
  if (params.getAll("key").length !== 1 || !equalSecret(params.get("key"), config.secret))
    throw new VoteError("invalid_confirmation", 403);
  if (params.get("test") === "true") return null;
  if (params.getAll("p_resp").length !== 1) throw new VoteError("invalid_vote");
  const token = trackingToken(params.get("p_resp"));
  return { token, eventId: token, votedAt: null };
}
