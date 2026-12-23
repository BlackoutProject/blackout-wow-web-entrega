import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { VerifiedVote, VoteProviderConfig } from "./types";

export class VoteError extends Error {
  constructor(public readonly code: string, public readonly status = 400) { super(code); }
}

export function digest(value: string) { return createHash("sha256").update(value).digest(); }
export function equalSecret(value: unknown, expected: string) {
  return typeof value === "string" && value.length <= 512 && expected.length >= 24 &&
    timingSafeEqual(digest(value), digest(expected));
}

function validKey(value: unknown, config: VoteProviderConfig) {
  if (config.secretHash === undefined) return equalSecret(value, config.secret);
  return typeof value === "string" && value.length >= 24 && value.length <= 512 &&
    equalSecret(digest(value).toString("hex"), config.secretHash);
}

// One malformed listing must never disable unrelated providers.
export function validProviders(raw: string | undefined) {
  const valid: Record<string, VoteProviderConfig> = Object.create(null);
  if (!raw) return valid;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return valid; }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return valid;
  for (const [key, config] of Object.entries(parsed)) {
    try { Object.assign(valid, parseProviderConfig(JSON.stringify({ [key]: config }))); }
    catch { /* Invalid entries stay disabled. */ }
  }
  return valid;
}

export function trackingToken(value: unknown): string {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{24}$/.test(value)) throw new VoteError("invalid_vote");
  return value;
}

export function parseProviderConfig(raw: string | undefined): Record<string, VoteProviderConfig> {
  if (!raw) return Object.create(null) as Record<string, VoteProviderConfig>;
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new VoteError("not_ready", 503); }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new VoteError("not_ready", 503);
  const allowed: Record<string, { hosts: string[]; mode: VoteProviderConfig["mode"]; cooldown: number }> = {
    gametop: { hosts: ["gametop.gg"], mode: "gametop", cooldown: 43200 },
    privateserverindex: { hosts: ["privateserverindex.com"], mode: "psi", cooldown: 43200 },
    x100top: { hosts: ["x100top.com"], mode: "x100top", cooldown: 43200 },
    topserver: { hosts: ["topserver.live"], mode: "topserver", cooldown: 43200 },
    gtop100: { hosts: ["gtop100.com", "www.gtop100.com"], mode: "gtop100", cooldown: 86400 },
    xtremetop100: { hosts: ["www.xtremetop100.com"], mode: "postback", cooldown: 43200 },
    epictop100: { hosts: ["epictop100.com"], mode: "postback", cooldown: 43200 },
    ggserverlist: { hosts: ["ggserverlist.com"], mode: "postback", cooldown: 86400 },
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
    // TopG uses the server ID suffix for attribution and #vote to open its form.
    const topgPopup = key === "topg" && url.hash === "#vote";
    if (key === "topg" && (url.pathname !== "/wow-private-servers/server-686666-test" || url.search ||
      !v.voteUrl.endsWith("-{token}" + (topgPopup ? "#vote" : "")))) throw new VoteError("not_ready", 503);
    if (url.protocol !== "https:" || !known.hosts.includes(url.hostname) || url.username || url.password || url.port ||
      (url.hash && !topgPopup))
      throw new VoteError("not_ready", 503);
    if (["gametop","privateserverindex","x100top"].includes(key) && !/^[1-9][0-9]*$/.test(String(v.serverId ?? ""))) throw new VoteError("not_ready", 503);
    if (v.voteUrl.includes(v.secret) || !v.secret.trim() || v.secret !== v.secret.trim())
      throw new VoteError("not_ready", 503);
    if (key === "xtremetop100" && (url.pathname !== "/in.php" || url.searchParams.get("site") !== "1132379044" ||
      !["postback", "custom"].some(name => url.searchParams.get(name) === "test"))) throw new VoteError("not_ready", 503);
    if (key === "gtop100" && (url.pathname !== "/World-of-Warcraft/server-106096" ||
      url.searchParams.get("pingUsername") !== "test")) throw new VoteError("not_ready", 503);
    if (key === "privateserverindex" && (url.pathname !== "/server/blackout-wow/vote" || url.searchParams.get("userid") !== "test"))
      throw new VoteError("not_ready", 503);
    if (key === "x100top" && url.searchParams.get("user") !== "test") throw new VoteError("not_ready", 503);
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
  if (!validKey(b.secret, config)) throw new VoteError("invalid_confirmation", 403);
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
  if (params.getAll("key").length !== 1 || !validKey(params.get("key"), config))
    throw new VoteError("invalid_confirmation", 403);
  if (params.has("test")) return null;
  const field = config.key === "xtremetop100" ? "custom" : "p_resp";
  const allowed = new Set(["key", field, config.key === "xtremetop100" ? "votingip" : "ip"]);
  if ([...params.keys()].some(key => !allowed.has(key) || params.getAll(key).length !== 1))
    throw new VoteError("invalid_vote");
  const token = trackingToken(params.get(field));
  return { token, eventId: token, votedAt: null };
}

// GTop100 standard POST format. Their success code is the string "0".
export function verifyGTop100(config: VoteProviderConfig, params: URLSearchParams): VerifiedVote | null {
  if (params.getAll("pingbackkey").length !== 1 || !validKey(params.get("pingbackkey"), config))
    throw new VoteError("invalid_confirmation", 403);
  if (params.has("test") || params.getAll("Successful").length !== 1 || params.get("Successful") !== "0")
    return null;
  if (params.getAll("pingUsername").length !== 1) throw new VoteError("invalid_vote");
  const token = trackingToken(params.get("pingUsername"));
  return { token, eventId: token, votedAt: null };
}

// JSON pingbacks can mix accepted votes, failures and votes cast outside
// Blackout. Authenticate the envelope before considering any individual row.
export function verifyGTopBatch(config: VoteProviderConfig, body: unknown): VerifiedVote[] {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new VoteError("invalid_vote");
  const packet = body as Record<string, unknown>;
  if (!validKey(packet.pingbackkey, config)) throw new VoteError("invalid_confirmation", 403);
  if (String(packet.siteid) !== "106096" || !Array.isArray(packet.Common) || packet.Common.length > 50)
    throw new VoteError("invalid_vote");
  if (packet.test !== undefined && packet.test !== false) return [];
  const votes: VerifiedVote[] = [];
  for (const fields of packet.Common) {
    if (!Array.isArray(fields) || fields.length > 20) continue;
    const row: Record<string, unknown> = Object.create(null);
    const valid = fields.every(item => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return false;
      const keys = Object.keys(item);
      if (keys.length !== 1 || Object.hasOwn(row, keys[0])) return false;
      row[keys[0]] = item[keys[0]];
      return true;
    });
    if (!valid || (row.success !== 0 && row.success !== "0") || row.test !== undefined ||
        typeof row.pb_name !== "string" || !/^[0-3][a-f0-9]{23}$/.test(row.pb_name) ||
        !(typeof row.pb_id === "string" || Number.isSafeInteger(row.pb_id)) ||
        !/^[1-9]\d{0,19}$/.test(String(row.pb_id))) continue;
    votes.push({ token: row.pb_name, eventId: "pb:" + row.pb_id, votedAt: null });
  }
  return votes;
}

export function verifyIndex(config: VoteProviderConfig, params: URLSearchParams, authorization: string | null): VerifiedVote {
  if (!validKey(authorization?.match(/^Bearer (\S+)$/i)?.[1], config))
    throw new VoteError("invalid_confirmation", 403);
  const eventId = params.get("vote_id");
  if (params.size !== 4 || params.get("status") !== "success" || params.get("site_id") !== config.serverId ||
    !eventId || !/^[1-9]\d{0,19}$/.test(eventId)) throw new VoteError("invalid_vote");
  return { token: trackingToken(params.get("userid")), eventId, votedAt: null };
}

export function verifyX100(config: VoteProviderConfig, params: URLSearchParams, now = Date.now()): VerifiedVote {
  const token = trackingToken(params.get("user")), time = params.get("time");
  if (!time || !/^\d{10}$/.test(time) || Math.abs(Number(time)*1000 - now) > 300000 ||
      params.get("server") !== config.serverId || params.has("test") ||
      [...params.keys()].some(key => params.getAll(key).length !== 1)) throw new VoteError("invalid_vote");
  const mac = createHmac("sha256", config.secret).update(token + "|" + time).digest("hex");
  if (!equalSecret(params.get("sig"), mac)) throw new VoteError("invalid_confirmation", 403);
  return { token, eventId: token, votedAt: new Date(Number(time)*1000) };
}

export function verifyTopServer(config: VoteProviderConfig, params: URLSearchParams): VerifiedVote {
  if (params.size !== 2 || !validKey(params.get("key"), config))
    throw new VoteError("invalid_confirmation", 403);
  const token = trackingToken(params.get("reward"));
  return { token, eventId: token, votedAt: null };
}
