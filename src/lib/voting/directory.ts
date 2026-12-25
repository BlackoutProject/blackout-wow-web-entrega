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
  {
    key: "xtremetop100", name: "XtremeTop100",
    listing: "https://www.xtremetop100.com/sitedetails-1132379044",
    url: "https://www.xtremetop100.com/in.php?site=1132379044",
  },
  site("topofmmos", "Top Of MMOs", "https://topofmmos.com/site/474", "/vote"),
  {
    key: "serverlist101", name: "ServerList101",
    listing: "https://serverlist101.com/server/blackout-wow-255",
    url: "https://serverlist101.com/vote/blackout-wow-255",
  },
  site("nostalgic", "Nostalgic.gg", "https://nostalgic.gg/en/world-of-warcraft/blackout-wow-255"),
  site("top100arena", "Top100Arena", "https://www.top100arena.com/listing/102361", "/vote"),
  {
    key: "rankedprivate", name: "RankedPrivateServers",
    listing: "https://rankedprivateservers.com/server/wow-private-servers/blackout-wow-180",
    url: "https://rankedprivateservers.com/vote?id=180",
  },
  site("privateserverws", "Private-Server.ws", "https://private-server.ws/index.php?a=in&u=BlackoutWoW"),
  site("serveurprive", "Serveur-Prive.net", "https://serveur-prive.net/world-of-warcraft/blackout-wow-255", "/vote"),
  {
    key: "voterank", name: "VoteRank",
    listing: "https://voterank.net/server/blackout-wow-255-wotlk-3-3-5a-custom",
    url: "https://voterank.net/vote/blackout-wow-255-wotlk-3-3-5a-custom",
  },
  site("mmotopforge", "MMOTopForge", "https://mmotopforge.com/world-of-warcraft/d1567d64-208f-4795-b0a3-a2ce2e0c2614/details"),
  site("privateservernet", "Private-Server.net", "https://private-server.net/en/world-of-warcraft/blackout-wow-255-wotlk", "/vote"),
  site("privateservers", "PrivateServers.com", "https://privateservers.com/games/world-of-warcraft/blackout-wow-255", "#vote"),
  {
    key: "supremetop100", name: "SupremeTop100",
    listing: "https://supremetop100.com/top-world-of-warcraft/blackout-wow-255",
    url: "https://supremetop100.com/vote/70055ae4-82ac-45b6-b615-f3f330208adb",
  },
  {
    key: "mmotop100", name: "MMOTop100",
    listing: "https://mmotop100.com/server/46",
    url: "https://mmotop100.com/vote/46",
  },
  site("rankserveur", "RankServeur", "https://rankserveur.com/en/server/world-of-warcraft-blackout-wow-255"),
  site("gtopservers", "GTopServers", "https://gtopservers.com/server/blackout-wow-255-my2yuhle"),
  site("topprivateservers", "TopPrivateServers.gg", "https://topprivateservers.gg/vote/241"),
  {
    key: "topmmo", name: "TopMMO.online",
    listing: "https://www.topmmo.online/server/blackout-wow-255",
    url: "https://www.topmmo.online/vote/blackout-wow-255",
  },
  site("silkroadtop", "SilkroadTopServers", "https://silkroadtopservers.com/sitedetails.php?id=437"),
  site("mutop100", "MuTop100", "https://www.mutop100.com/wow/blackout-wow-255-659"),
  site("wowservers", "WoWServers.net", "https://wowservers.net/servers/blackout-wow-custom-wotlk-335-site-url-90931161"),
  site("arenatop100", "ArenaTop100", "https://arenatop100.com/details/blackout-wow-255"),
  site("mmorpgtop", "MMORPG.top", "https://wow.mmorpg.top/server/232"),
] as const;
export type VoteDirectoryKey = typeof voteDirectory[number]["key"];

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
