import "server-only";
import { createHmac } from "node:crypto";
import { limitedBody } from "./http";
import { equalSecret, VoteError } from "./protocol";
import type { voteDirectory } from "./directory";

type Site = typeof voteDirectory[number];
type Row = Record<string,unknown>;

// Only documented Blackout listings. Never take a URL or redirect from a callback.
const destinations: Partial<Record<Site["key"], (site: Site, token: string) => string>> = {
  toprealms: (s,t) => s.url + "?username=" + encodeURIComponent(t),
  mmotop100: (s,t) => s.url + "?u=" + t,
  mmtop200: (s,t) => s.url + "/" + t,
  elitetop100x: (s,t) => s.url + "?postback=" + t,
  gametoor: (s,t) => s.url + "/" + t,
  rankmu: (s,t) => s.listing + "?account=" + t + "#vote",
  privateserverws: (s,t) => s.url + "&id=" + t,
  topprivateservers: (s,t) => s.url + "/" + t,
  dangertop100: (s,t) => s.url + "?username=" + t,
  gtopservers: (_,t) => "https://gtopservers.com/vote/blackout-wow-255-my2yuhle/" + t,
  rankserveur: (s,t) => s.url + "?player=" + t,
};

export function destination(key: Site["key"]) {
  return destinations[key];
}

export function only(params: URLSearchParams, name: string) {
  return params.getAll(name).length === 1 ? params.get(name) : null;
}

function requireSecret(actual: unknown, secret: string) {
  if (!equalSecret(actual,secret)) throw new VoteError("invalid_confirmation",403);
}

function requirePost(request: Request) {
  if (request.method !== "POST") throw new VoteError("invalid_method",405);
}

export async function form(request: Request) {
  requirePost(request);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/x-www-form-urlencoded")
    throw new VoteError("invalid_request",415);
  return new URLSearchParams((await limitedBody(request)).toString("utf8"));
}

function fresh(value: unknown) {
  const ms = /^\d{10}(?:\d{3})?$/.test(String(value)) ?
    Number(value) * (String(value).length === 10 ? 1000 : 1) :
    typeof value === "string" && /(?:Z|[+-]\d\d:\d\d)$/.test(value) ? Date.parse(value) : NaN;
  if (!Number.isFinite(ms) || ms < Date.now()-3600000 || ms > Date.now()+120000)
    throw new VoteError("expired_vote",410);
  return ms;
}

function positive(value: unknown) {
  return value === true || value === 1 || value === "1";
}

function eventId(value: unknown) {
  return typeof value === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(value) && !/^0+$/.test(value);
}

function mac(secret: string, value: string | Buffer) {
  return createHmac("sha256",secret).update(value).digest("hex");
}

export async function readProviderReceipt(request: Request, key: string, secret: string) {
  const query = new URL(request.url).searchParams;
  if (query.has("test")) return null;
  if (key === "dangertop100" || key === "gtopservers" || key === "rankserveur" || key === "toprealms") {
    requirePost(request);
    if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
      throw new VoteError("invalid_request",415);
    const raw = await limitedBody(request);
    if (key === "toprealms") requireSecret(request.headers.get("x-toprealms-signature"),mac(secret,raw));
    else if (key === "rankserveur") requireSecret(request.headers.get("x-rs-signature"),"sha256="+mac(secret,raw));
    else if (key === "dangertop100") requireSecret(request.headers.get("x-signature"),mac(secret,raw));
    else requireSecret(only(query,"secret"),secret);
    let row: Row;
    try { row = JSON.parse(raw.toString("utf8")); } catch { throw new VoteError("invalid_request"); }
    if (!row || (row.test !== undefined && row.test !== false)) return null;
    if (key === "rankserveur") {
      const data = row.data as Row | undefined;
      if (request.headers.get("x-rs-event") !== "vote.created" || row.type !== "vote.created" ||
          data?.server_id !== "cc1be551-16d7-4b27-88c4-c2fc4ea58a4a" || data.test || !eventId(data.vote_id)) return null;
      return {token:data.player_name,at:fresh(data.voted_at),id:data.vote_id};
    }
    if (row.event !== "vote") return null;
    if (key === "toprealms") {
      if ((row.server_id !== 171 && row.server_id !== "171") ||
          (row.success !== undefined && row.success !== true) ||
          typeof row.username !== "string" || typeof row.timestamp !== "string" ||
          !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(row.timestamp)) return null;
      const at = fresh(row.timestamp);
      const utc = row.timestamp.includes(".") ? row.timestamp : row.timestamp.replace("Z",".000Z");
      if (new Date(at).toISOString() !== utc) return null;
      // There is no provider event ID. The authenticated reference is the
      // receipt, so even retries with a new timestamp cannot pay twice.
      return {token:row.username, at};
    }
    if (key === "gtopservers") {
      if (row.server_id !== "aa6b6f6c-9295-47d6-a415-602c9d2a9a6e" || row.source !== "gtopservers.com") return null;
      return { token:row.username, at:fresh(row.voted_at) };
    }
    if ((row.server_id !== 116 && row.server_id !== "116") || !positive(row.success) ||
        (row.nickname !== undefined && row.nickname !== row.userId)) return null;
    return {token:row.userId,at:fresh(row.ts)};
  }

  if (key === "mmotop100") {
    const data = request.method === "GET" ? query : await form(request);
    if (data.has("test") && only(data,"test") !== "0") return null;
    const values = ["vote_id","server_id","user","ip","time"].map(name => only(data,name));
    const [id,server,token] = values;
    if (!eventId(id) || server !== "46" || values.some(v => !v || v.includes("|"))) return null;
    requireSecret(only(data,"sig"),mac(secret,values.join("|")));
    return { token, at:fresh(values[4]), id };
  }

  if (key === "elitetop100x" || key === "rankmu") {
    if (request.method !== "GET") throw new VoteError("invalid_method",405);
    requireSecret(only(query,key === "rankmu" ? "key" : "secret"),secret);
    if (key === "elitetop100x") return {token:only(query,"custom")};
    const id = only(query,"vid");
    if (only(query,"site") !== "rankmu" || !eventId(id)) return null;
    return { token:only(query,"account"), id };
  }

  const data = await form(request);
  if (data.has("test")) return null;
  const get = (name: string) => only(data,name);
  switch (key) {
    case "mmtop200":
      requireSecret(get("postback_password"),secret);
      return get("vote_counted") === "1" ? { token:get("uid") } : null;
    case "gametoor":
      requireSecret(get("key"),secret);
      return get("already_voted") === "0" ? { token:get("custom") } : null;
    case "privateserverws":
      requireSecret(get("secret"),secret);
      return get("voted") === "1" ? { token:get("userid") } : null;
    case "topprivateservers": {
      requireSecret(get("secretkey"),secret);
      const custom = get("custom");
      if (!custom || !/^[a-z0-9]{1,32}$/i.test(custom) ||
          (data.has("success") && get("success") !== "1") ||
          (data.has("voted") && get("voted") !== "1") ||
          (data.has("already_voted") && get("already_voted") !== "0")) return null;
      return {token:custom};
    }
    default: throw new VoteError("provider_unavailable",409);
  }
}
