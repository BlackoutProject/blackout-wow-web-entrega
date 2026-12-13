/** Keep the same accounting key for the form and its public listing. */
function site<K extends string>(key: K, name: string, listing: string, form: "" | "#vote" | "/vote" = "") {
  return {key, name, listing, url: listing + form};
}

export const voteDirectory = [
  site("topg", "TopG", "https://www.topg.org/wow-private-servers/server-686666", "#vote"),
  site("gtop100", "GTop100", "https://gtop100.com/World-of-Warcraft/server-106096"),
  site("gametop", "GameTop.gg", "https://gametop.gg/servers/world-of-warcraft/blackout-wow"),
  site("ggserverlist", "GGServerList", "https://ggserverlist.com/wow/server/blackout-wow-custom", "/vote"),
  site("gamestop200", "GamesTop200", "https://www.gamestop200.com/details/937", "/vote"),
  site("topserver", "TopServer.live", "https://topserver.live/blackout-wow-custom-wotlk-335", "/vote"),
  site("privateserverhub", "PrivateServerHub", "https://www.privateserverhub.com/servers/blackout-wow", "#vote"),
  site("epictop100", "EpicTop100", "https://epictop100.com/vote/133"),
  site("x100top", "X100Top", "https://x100top.com/server/blackout-wow-custom/"),
  site("privateserverindex", "PrivateServerIndex", "https://privateserverindex.com/server/blackout-wow", "/vote"),
] as const;
export type VoteDirectoryKey = typeof voteDirectory[number]["key"];

// These listings worked from a second network but timed out locally on 2026-12-13.
// This only affects presentation. Eligibility is always decided by the ledger.
export const slowDirectories = new Set<VoteDirectoryKey>(["epictop100", "x100top", "privateserverindex"]);

export function newVoteRequestId(source: Crypto = globalThis.crypto): string {
  if (typeof source.randomUUID === "function") return source.randomUUID();
  const bytes = source.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
}
export type VoteClickSummary = {
  balance: string;
  alias?: string;
  history: {id:string;provider:string;at:string;points:number}[];
  serverNow: string;
  providers: {key: VoteDirectoryKey; nextVoteAt: string | null}[];
};
