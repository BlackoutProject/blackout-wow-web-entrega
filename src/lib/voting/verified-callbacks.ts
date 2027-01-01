import "server-only";
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { voteDirectory, type VoteDirectoryKey } from "./directory";
import { equalSecret, parseProviderConfig, verifyGameTop, verifyPostback, VoteError } from "./protocol";
import { limitedJson } from "./http";
import { destination, form, only as one, readProviderReceipt } from "./provider-receipts";
import { liveProvider, pilotAccount, signedTopRealms, siteSecret } from "./provider-settings";
import type { webLedger } from "./web-ledger";

type Wallet = ReturnType<typeof webLedger>;

// Callback providers must be enabled individually after the owner has connected
// the correct listing. No callback credentials are ever sent to the browser.
export function callbackConfig(key: VoteDirectoryKey) {
  if (key === "toprealms" && !signedTopRealms()) return null;
  const encryptionKey = process.env.BLACKOUT_VOTE_INTENT_KEY ?? "";
  if (!/^[0-9a-f]{64}$/i.test(encryptionKey)) return null;
  if (key === "gtop100" || key === "rulocus") {
    const secret = siteSecret(key) ?? (key === "gtop100" ? process.env.GTOP100_PINGBACK_KEY : process.env.RULOCUS_CALLBACK_SECRET);
    return secret && secret.length >= (key === "rulocus" ? 32 : 24) && secret !== encryptionKey ?
      { secret, template: null } : null;
  }
  const secret = siteSecret(key);
  if (secret && destination(key)) return {secret, template:null};
  if (secret && key === "gametop") {
    return {secret, template:parseProviderConfig(JSON.stringify({gametop:{
      secret,serverId:"381",voteUrl:"https://gametop.gg/vote/blackout-wow?username={token}",
    }})).gametop};
  }
  if (key === "topg" || key === "gametop") {
    try {
      const template = parseProviderConfig(process.env.BLACKOUT_VERIFIED_PROVIDERS_JSON)[key];
      if (template && template.secret !== encryptionKey) return { secret: template.secret, template };
    } catch { /* Invalid optional provider configuration cannot block the wallet. */ }
  }
  return null;
}

function intentKey() {
  const value = process.env.BLACKOUT_VOTE_INTENT_KEY ?? "";
  if (!/^[0-9a-f]{64}$/i.test(value)) throw new VoteError("not_ready",503);
  return Buffer.from(value,"hex");
}

// The private pilot has a single recipient. Its short reference can be checked
// without reading or writing SQL, and can never be accepted as a paid intent.
function trialCode(key: string, account: string, stamp: string) {
  return stamp + createHmac("sha256",intentKey()).update("trial:"+key+":"+account+":"+stamp).digest("hex").slice(0,16);
}

async function payableLink(key: string, account: string, now: number, ledger: Pick<Wallet,"shortLink">) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm",intentKey(),nonce);
  cipher.setAAD(Buffer.from(key));
  const payload = Buffer.alloc(8);
  payload.writeUInt32BE(Number(account));
  payload.writeUInt32BE(Math.floor(now / 1000),4);
  const sealed = Buffer.concat([nonce,cipher.update(payload),cipher.final(),cipher.getAuthTag()]).toString("hex");
  return key === "topprivateservers" || key === "toprealms"
    ? ledger.shortLink(account,key,sealed,now+3600000)
    : {token:sealed, expires:now+3600000};
}

export async function callbackUrl(site: typeof voteDirectory[number], account: string, now: number,
  ledger: Pick<Wallet,"shortLink">, pilot = false) {
  const config = callbackConfig(site.key);
  if (!config || !/^[1-9]\d{0,9}$/.test(account) || Number(account) > 0xffffffff)
    throw new VoteError("provider_unavailable",409);
  const {token,expires} = pilot
    ? {token:trialCode(site.key,account,Math.floor(now / 1000).toString(16)),expires:now+3600000}
    : await payableLink(site.key,account,now,ledger);
  const target = destination(site.key);
  const url = new URL(target ? target(site,token) :
    config.template ? config.template.voteUrl.replace("{token}",token) : site.url);
  if (site.key === "gtop100") {
    url.searchParams.set("vote","1");
    url.searchParams.set("pingUsername",token);
  }
  if (site.key === "rulocus") {
    url.searchParams.set("callback",token);
    url.searchParams.set("username",token.slice(0,12));
  }
  return { url: url.href, expires, attempt: token };
}

function readIntent(key: string, token: unknown, votedAt?: number) {
  if (key.startsWith("trial:")) {
    const account = process.env.BLACKOUT_VOTE_PILOT_ACCOUNT ?? "";
    if (!pilotAccount(account) || typeof token !== "string" || !/^[a-f0-9]{24}$/.test(token)) return null;
    const stamp = token.slice(0,8);
    const issued = parseInt(stamp,16)*1000;
    const age = Date.now() - issued;
    if (age < -5000 || age > 3600000 || (votedAt !== undefined && votedAt < issued - 5000)) return null;
    return equalSecret(token,trialCode(key.slice(6),account,stamp)) ? {account,token} : null;
  }
  if (typeof token !== "string" || !/^[a-f0-9]{72}$/i.test(token)) return null;
  const bytes = Buffer.from(token,"hex");
  const decipher = createDecipheriv("aes-256-gcm",intentKey(),bytes.subarray(0,12));
  decipher.setAAD(Buffer.from(key));
  decipher.setAuthTag(bytes.subarray(20));
  try {
    const data = Buffer.concat([decipher.update(bytes.subarray(12,20)),decipher.final()]);
    const issued = data.readUInt32BE(4) * 1000;
    const age = Date.now() - issued;
    if (age < -5000 || age > 3600000 || (votedAt !== undefined && votedAt < issued - 5000)) return null;
    return {account: String(data.readUInt32BE()), token: bytes.toString("hex")};
  } catch { return null; }
}

export async function confirmedCallbacks(request: Request, key: string, ledger?: Pick<Wallet,"resolveLink">) {
  const site = voteDirectory.find(s => s.key === key);
  const config = site && callbackConfig(site.key);
  if (!site || !config) throw new VoteError("provider_unavailable",409);
  const scope = liveProvider(key) ? key : "trial:"+key;
  const params = new URL(request.url).searchParams;
  if (destination(site.key)) {
    const row = await readProviderReceipt(request,key,config.secret);
    if (!row || typeof row.token !== "string") return [];
    let token: string | null = row.token;
    if ((key === "topprivateservers" || key === "toprealms") && scope === key) {
      if (!ledger) throw new VoteError("not_ready",503);
      token = await ledger.resolveLink(token.toLowerCase());
    }
    const intent = readIntent(scope,token,row.at);
    return intent ? [{...intent,token:row.id ? "event:"+row.id : intent.token}] : [];
  }
  if (key === "gtop100" && request.method === "POST") {
    const body = await limitedJson(request,32768);
    if (!body || typeof body !== "object" || !("pingbackkey" in body) || !equalSecret(body.pingbackkey,config.secret))
      throw new VoteError("invalid_confirmation",403);
    if (!("siteid" in body) || (body.siteid !== 106096 && body.siteid !== "106096") ||
        !("Common" in body) || !Array.isArray(body.Common) || body.Common.length > 50)
      throw new VoteError("invalid_vote");
    if ("test" in body && body.test !== false) return [];
    return body.Common.flatMap(row => {
      if (!Array.isArray(row)) return [];
      const fields = new Map<string,unknown>();
      for (const part of row) {
        if (!part || typeof part !== "object" || Array.isArray(part)) return [];
        for (const [k,v] of Object.entries(part)) {
          if (fields.has(k)) return [];
          fields.set(k,v);
        }
      }
      if (fields.has("test") || (fields.get("success") !== 0 && fields.get("success") !== "0") ||
          !Number.isSafeInteger(fields.get("pb_id")) || Number(fields.get("pb_id")) <= 0 ||
          fields.get("reason") !== "Vote accepted") return [];
      const verified = readIntent(scope,fields.get("pb_name"));
      return verified ? [verified] : [];
    });
  }
  if (params.has("test")) return [];
  let intent;
  if (key === "rulocus") {
    let data = params;
    if (request.method === "POST" && !params.has("callback")) {
      data = await form(request);
      if (data.has("test")) return [];
    }
    if (!equalSecret(one(data,"secret"),config.secret)) throw new VoteError("invalid_confirmation",403);
    intent = readIntent(scope,one(data,"callback"));
  } else if (key === "topg" && config.template && request.method === "GET") {
    const proof = verifyPostback(config.template,params);
    intent = proof && readIntent(scope,proof.token);
  } else if (key === "gametop" && config.template && request.method === "POST") {
    const proof = verifyGameTop(config.template,await limitedJson(request),request.headers.get("idempotency-key"));
    intent = proof && readIntent(scope,proof.token,proof.votedAt?.getTime());
  } else throw new VoteError("invalid_method",405);
  return intent ? [intent] : [];
}
