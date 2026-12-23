import "server-only";
import { randomUUID } from "node:crypto";
import { connectionOptions, type ConnectionState } from "./connection-options";
import { voteDirectory, type VoteDirectoryKey } from "./directory";
import { digest, parseProviderConfig, VoteError } from "./protocol";
import type { VoteProviderConfig } from "./types";

export type Connections = Partial<Record<VoteDirectoryKey, {
  generation: string; secretHash: string; serverId?: string; owner: string; verifiedAt?: number;
}>>;
type Settings = Record<string, VoteProviderConfig>;

function outbound(key: VoteDirectoryKey, url: string) {
  switch (key) {
    case "topg": return url.replace("#vote", "-{token}#vote");
    case "gtop100": return url + "?vote=1&pingUsername={token}";
    case "gametop": return url + "?username={token}";
    case "privateserverindex": return url + "?userid={token}";
    case "xtremetop100": return url + "&postback={token}";
    case "epictop100":
    case "ggserverlist": return url + "?p={token}";
    case "topserver": return url + "?reward={token}";
    default: throw new VoteError("provider_unavailable", 409);
  }
}

// The settings file contains only digests. Even a digest submitted as a key
// gets hashed again. Signed HMAC integrations must use server secrets instead.
export function configuredSites(base: Settings, connections: Connections = {}, wallet?: string) {
  const result: Settings = Object.assign(Object.create(null), base);
  for (const {key, url} of voteDirectory) {
    const row = connections[key];
    if (!row || result[key] || (wallet && !row.verifiedAt && row.owner !== wallet)) continue;
    if (!/^[a-f0-9]{64}$/.test(row.secretHash) || !row.generation) continue;
    try {
      const config = parseProviderConfig(JSON.stringify({ [key]: {
        voteUrl: outbound(key, url), secret:row.secretHash, serverId:row.serverId,
      } }))[key];
      result[key] = {...config, secret:"", secretHash:row.secretHash, generation:row.generation};
    } catch { /* Leave just this provider offline. */ }
  }
  return result;
}

export function overview(base: Settings, connections: Connections = {}): ConnectionState[] {
  return voteDirectory.map(({key}) => {
    const managed = !!base[key] || key === "gamestop200";
    const row = managed ? undefined : connections[key];
    return { key, managed, generation:row?.generation, verifiedAt:row?.verifiedAt,
      status: key === "privateserverhub" ? "support" : managed ? "configured" :
        row?.verifiedAt ? "live" : row ? "pilot" : "off" };
  });
}

export function editConnection(base: Settings, connections: Connections, owner: string, value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new VoteError("invalid_request");
  const input = value as Record<string, unknown>;
  const site = voteDirectory.find(s => s.key === input.key);
  if (!site || Object.hasOwn(base, site.key)) throw new VoteError("provider_unavailable",409);
  const {key} = site;
  const {mode} = connectionOptions[key];
  if (mode !== "url" && mode !== "key" && mode !== "listing") throw new VoteError("provider_unavailable",409);
  if (connections[key]?.generation !== input.generation) throw new VoteError("stale",409);
  if (input.action === "remove" && connections[key]) { delete connections[key]; return; }
  if (connections[key] || input.action !== "prepare" || typeof input.secret !== "string" ||
      !/^[!-~]{24,512}$/.test(input.secret) || (mode === "url" && !/^[a-f0-9]{64}$/.test(input.secret)))
    throw new VoteError("invalid_request");
  const hash = digest(input.secret).toString("hex");
  if (Object.values(connections).some(row=>row.secretHash === hash) ||
      Object.values(base).some(row=>digest(row.secret).toString("hex") === hash)) throw new VoteError("duplicate_key",409);
  const serverId = mode === "listing" ? input.serverId : undefined;
  if (mode === "listing" && (typeof serverId !== "string" || !/^[1-9]\d{0,18}$/.test(serverId)))
    throw new VoteError("invalid_request");
  const row = { owner, secretHash:hash, serverId:serverId as string | undefined, generation:randomUUID() };
  if (!configuredSites(base,{[key]:row})[key]) throw new VoteError("invalid_request");
  connections[key] = row;
}
