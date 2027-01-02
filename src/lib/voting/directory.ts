/** Keep the same accounting key for the form and its public listing. */
function site<K extends string>(key: K, name: string, listing: string, form: "" | "#vote" | "/vote" = "") {
  return {key, name, listing, url: listing + form};
}

// Shared display order for cards, filters and rules. Prioritize reach among
// WoW players and the relevance of the listing to custom realms. A high
// Blackout position on a smaller list is a secondary signal.
export const voteDirectory = [
  {
    key: "xtremetop100", name: "XtremeTop100",
    listing: "https://www.xtremetop100.com/sitedetails-1132379044",
    url: "https://www.xtremetop100.com/in.php?site=1132379044",
  },
  site("gtop100", "GTop100", "https://gtop100.com/World-of-Warcraft/server-106096"),
  site("topg", "TopG", "https://www.topg.org/wow-private-servers/server-686666", "#vote"),
  {
    key: "rulocus", name: "RULOCUS",
    listing: "https://www.rulocus.com/top-wow-private-servers/blackout-wow-255/",
    url: "https://www.rulocus.com/top-wow-private-servers/blackout-wow-255/vote/",
  },
  site("serveurprive", "Serveur-Prive.net", "https://serveur-prive.net/world-of-warcraft/blackout-wow-255", "/vote"),
  {
    key: "x100top", name: "X100Top",
    listing: "https://x100top.com/server/blackout-wow-custom/",
    url: "https://x100top.com/vote/blackout-wow-custom/",
  },
  site("warperia", "Warperia", "https://warperia.com/server/blackout-wow-255/overview/"),
  {
    key: "topforge", name: "TopForge",
    listing: "https://topforge.live/server/blackout-wow-255",
    url: "https://topforge.live/vote/blackout-wow-255",
  },
  site("topprivateservers", "TopPrivateServers.gg", "https://topprivateservers.gg/vote/241"),
  site("topofmmos", "Top Of MMOs", "https://topofmmos.com/site/474", "/vote"),
  site("mmotopforge", "MMOTopForge", "https://mmotopforge.com/world-of-warcraft/d1567d64-208f-4795-b0a3-a2ce2e0c2614/details"),
  site("gametop", "GameTop.gg", "https://gametop.gg/servers/world-of-warcraft/blackout-wow"),
  {
    key: "mmotop100", name: "MMOTop100",
    listing: "https://mmotop100.com/server/46",
    url: "https://mmotop100.com/vote/46",
  },
  site("topserver", "TopServer.live", "https://topserver.live/blackout-wow-custom-wotlk-335", "/vote"),
  site("epictop100", "EpicTop100", "https://epictop100.com/vote/133"),
  site("gtopservers", "GTopServers", "https://gtopservers.com/server/blackout-wow-255-my2yuhle"),
  site("privateservernet", "Private-Server.net", "https://private-server.net/en/world-of-warcraft/blackout-wow-255-wotlk", "/vote"),
  site("pvperz", "pvperz", "https://pvperz.com/en/wow/server/blackout-wow", "/vote"),
  {
    key: "rankedprivate", name: "RankedPrivateServers",
    listing: "https://rankedprivateservers.com/server/wow-private-servers/blackout-wow-180",
    url: "https://rankedprivateservers.com/vote?id=180",
  },
  site("privateserverindex", "PrivateServerIndex", "https://privateserverindex.com/server/blackout-wow", "/vote"),
  site("ggserverlist", "GGServerList", "https://ggserverlist.com/wow/server/blackout-wow-custom", "/vote"),
  site("playserverlist", "PlayServerList", "https://playserverlist.com/world-of-warcraft/blackout-wow-255"),
  {
    key: "toppsarena", name: "TopPSArena",
    listing: "https://toppsarena.com/servers/blackoutwow-255-9e5218",
    url: "https://toppsarena.com/vote/309",
  },
  {
    key: "toprealms", name: "TopRealms",
    listing: "https://toprealms.com/s/blackout-wow-255",
    url: "https://toprealms.com/vote/blackout-wow-255",
  },
  site("gamestop200", "GamesTop200", "https://www.gamestop200.com/details/937", "/vote"),
  {
    key: "supremetop100", name: "SupremeTop100",
    listing: "https://supremetop100.com/top-world-of-warcraft/blackout-wow-255",
    url: "https://supremetop100.com/vote/70055ae4-82ac-45b6-b615-f3f330208adb",
  },
  site("dangertop100", "DangerTop100", "https://www.dangertop100.com/server/blackout-wow", "/vote"),
  site("vtop100", "VTOP100", "https://vtop100.com/vote/15675-blackout-wow"),
  {
    key: "topserversgames", name: "Topservers.games",
    listing: "https://topservers.games/server/67",
    url: "https://topservers.games/vote/67",
  },
  {
    key: "topserverssite", name: "TopServers.Site",
    listing: "https://topservers.site/wow/listings/blackout-wow-255",
    // The vote form is on the listing. Browsers without text fragments use the overview.
    url: "https://topservers.site/wow/listings/blackout-wow-255#listing-overview:~:text=Vote%20for%20this%20listing",
  },
  site("privategameservers", "PrivateGameServers", "https://privategameservers.com/game/blackout-wow-255", "/vote"),
  site("rankserveur", "RankServeur", "https://rankserveur.com/en/server/world-of-warcraft-blackout-wow-255"),
  site("gamingtoplist", "GamingToplist", "https://gamingtoplist.net/vote/13"),
  {
    key: "servertop100", name: "ServerTop100",
    listing: "https://servertop100.com/server/blackoutwow255",
    url: "https://servertop100.com/vote/blackoutwow255",
  },
  site("bestservers", "BestServers.com", "https://bestservers.com/server/4082", "/vote"),
  site("privateserverws", "Private-Server.ws", "https://private-server.ws/index.php?a=in&u=BlackoutWoW"),
  {
    key: "elitetop100x", name: "EliteTop100x",
    listing: "https://www.elitetop100x.com/server/2325",
    url: "https://www.elitetop100x.com/vote/2325",
  },
  {
    key: "mmtop200", name: "MMTop200",
    listing: "https://mmtop200.com/details/world-of-warcraft/blackout-wow-255-5437",
    url: "https://mmtop200.com/vote/5437",
  },
  {
    key: "gametoor", name: "Gametoor",
    listing: "https://gametoor.com/world-of-warcraft/blackout-wow-25/3313",
    url: "https://gametoor.com/in/3313",
  },
  {
    key: "mtop", name: "MTop",
    listing: "https://mtop.site/page/details/siteid/377291798211361970615",
    url: "https://mtop.site/page/vote/site/377291798211361970615",
  },
  {
    key: "etopgames", name: "eTopGames",
    listing: "https://www.etopgames.com/details/BlackoutWoW/",
    url: "https://www.etopgames.com/index.php?a=in&u=BlackoutWoW",
  },
  site("rankmu", "RankMU", "https://rankmu.com/server/blackout-wow-255", "#vote"),
  site("mutop100", "MuTop100", "https://www.mutop100.com/wow/blackout-wow-255-659"),
] as const;

// Unavailable listings cannot accept clicks. Keep their keys and timing rules
// for previously issued receipts, including any still awaiting reconciliation.
const pausedSites = [
  {
    key: "silkroadtop", name: "SilkroadTopServers",
    listing: "https://silkroadtopservers.com/sitedetails.php?id=437",
    url: "https://silkroadtopservers.com/server.php?id=437",
  },
  {
    key: "voterank", name: "VoteRank",
    listing: "https://voterank.net/server/blackout-wow-255-wotlk-3-3-5a-custom",
    url: "https://voterank.net/vote/blackout-wow-255-wotlk-3-3-5a-custom",
  },
  {
    key: "topmmo", name: "TopMMO.online",
    listing: "https://www.topmmo.online/server/blackout-wow-255",
    url: "https://www.topmmo.online/vote/blackout-wow-255",
  },
  {
    key: "gameservertop", name: "GameServerTop",
    listing: "https://gameservertop.com/en/server/blackout-wow-255",
    url: "https://gameservertop.com/en/vote/blackout-wow-255",
  },
] as const;
export const voteReceiptDirectory = [...voteDirectory, ...pausedSites] as const;
export type VoteReceiptKey = typeof voteReceiptDirectory[number]["key"];
export type VoteDirectoryKey = typeof voteDirectory[number]["key"];

export function newVoteRequestId(source: Crypto = globalThis.crypto): string {
  if (typeof source.randomUUID === "function") return source.randomUUID();
  const bytes = source.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
}
export type TokenMailbox = {
  sent: number;
  characters: { guid: number; name: string; level: number; online: boolean }[];
  recent: { name: string; amount: number; at: string }[];
};
export type VoteClickSummary = {
  mailbox?: TokenMailbox;
  // Only for the private pilot when we can read credits but not delivery receipts.
  receivedOnly?: true;
  pilot?: {url:string; attempt:string; expires:number; check:boolean};
  voteScope?: string;
  balance: string | null;
  prize?: {month: string; rank: number; points: number; at: string};
  award?: {kind: "gift" | "opening"; points: number; at: string; giftAt?: string};
  // The full balance stays unknown while only post-migration receipts are readable.
  recentBalance?: string;
  recentHistory?: {id:string;provider:string;at:string;points:1;pending:boolean}[];
  pendingCount?: number;
  alias?: string;
  history: {id:string;provider:string;at:string;points:number}[];
  serverNow: string;
  providers: {key: VoteDirectoryKey; nextVoteAt: string | null; pending?: boolean; verification?: "click" | "check" | "callback" | null}[];
};
