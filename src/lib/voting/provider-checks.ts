import "server-only";
import { createHmac } from "node:crypto";
import { signedTopRealms, siteSecret } from "./provider-settings";
import { VoteError } from "./protocol";
import type { voteDirectory } from "./directory";

type Site = typeof voteDirectory[number];
export function apiConfig(site: Site["key"]) {
  if (site === "toprealms" && signedTopRealms()) return null;
  if (site !== "topofmmos" && site !== "bestservers" && site !== "toprealms") return null;
  const secret = siteSecret(site);
  return secret ? {key:site,secret} : null;
}

// A fresh pseudonym per attempt. Status is read-only so a failed SQL write can
// retry without consuming the provider's claim. Never use a shared IP as proof.
export function apiAttempt(site: Site, account: string, attempt: string, trial: boolean) {
  const config = apiConfig(site.key);
  if (!config) throw new VoteError("provider_unavailable",409);
  const player = createHmac("sha256",config.secret)
    .update(JSON.stringify([site.key,account,attempt,trial])).digest("hex").slice(0, config.key==="topofmmos" ? 32 : 16);
  const url = site.url + (config.key === "topofmmos" ? "" : config.key === "toprealms" ? "?username=" + player : "/" + player);
  return { player, url: config.key === "topofmmos" ? site.listing + "/" + player : url };
}

export async function confirmedByApi(site: Site, account: string, attempt: string, trial: boolean) {
  const config = apiConfig(site.key);
  if (!config) throw new VoteError("provider_unavailable",409);
  const {player} = apiAttempt(site,account,attempt,trial);
  const headers: Record<string,string> = {Accept:"application/json, text/plain"};
  let url: URL;
  if (config.key === "topofmmos") {
    url = new URL("https://topofmmos.com/api");
    url.search = new URLSearchParams({key:config.secret,TokenID:player,srvid:"474"}).toString();
  } else if (config.key === "bestservers") {
    url = new URL("https://bestservers.com/api/vote.php");
    url.search = new URLSearchParams({action:"status",key:config.secret,username:player}).toString();
  } else {
    url = new URL("https://toprealms.com/api/v1/vote-status");
    url.search = new URLSearchParams({server:"blackout-wow-255",username:player}).toString();
    headers.Authorization = "Bearer " + config.secret;
  }
  try {
    const response = await fetch(url.href,{redirect:"error",cache:"no-store",headers,signal:AbortSignal.timeout(6000)});
    if (!response.ok) throw new Error();
    const text = (await response.text()).trim();
    if (config.key === "toprealms") {
      const row = JSON.parse(text);
      if (typeof row?.voted !== "boolean" || row.test || row.claimed ||
          (row.username !== undefined && row.username !== player)) throw new Error();
      return row.voted ? player : null;
    }
    if (text === "0") return null;
    if (text !== (config.key === "topofmmos" ? "474" : "1")) throw new Error();
    return player;
  } catch {
    // Provider URLs can contain secrets. Never include the URL in the response or logs.
    throw new VoteError("verification_unavailable",503);
  }
}
