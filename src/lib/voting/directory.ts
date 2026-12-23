/** Keep the same accounting key for the form and its public listing. */
function site<K extends string>(key: K, name: string, listing: string, form: "" | "#vote" | "/vote" = "") {
  return {key, name, listing, url: listing + form};
}

export const voteDirectory = [
  site("topg", "TopG", "https://www.topg.org/wow-private-servers/server-686666", "#vote"),
  site("gtop100", "GTop100", "https://gtop100.com/World-of-Warcraft/server-106096"),
  {
    key: "gametop", name: "GameTop.gg",
    listing: "https://gametop.gg/servers/world-of-warcraft/blackout-wow",
    url: "https://gametop.gg/vote/blackout-wow",
  },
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
] as const;
export type VoteDirectoryKey = typeof voteDirectory[number]["key"];

export type VoteClickSummary = {
  balance: string;
  alias?: string;
  history: {id:string;provider:string;at:string;points:number}[];
  serverNow: string;
  providers: {key: VoteDirectoryKey; nextVoteAt: string | null; verifiable?: boolean; lookup?: boolean; pendingUntil?: string | null}[];
};
