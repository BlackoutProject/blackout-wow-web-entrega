import type { VoteDirectoryKey } from "./directory";

type Rule = {source: string} & (
  | {hours: number; local?: true}
  | {utcHours: 12 | 24}
  | {monthly: true}
);
/** local marks a Blackout reward interval when the listing has no published timer. */
export const voteCooldowns: Record<VoteDirectoryKey, Rule> = {
  topg: {hours: 6, source: "https://www.topg.org/faq"},
  gtop100: {hours: 24, source: "https://gtop100.com/site/tos"},
  gametop: {hours: 12, source: "https://gametop.gg/faq"},
  ggserverlist: {hours: 24, source: "https://ggserverlist.com/help"},
  gamestop200: {hours: 12, source: "https://www.gamestop200.com/how-it-works"},
  epictop100: {hours: 12, source: "https://epictop100.com/faq"},
  x100top: {hours: 12, source: "https://x100top.com/vote-rewards/"},
  topserver: {hours: 12, source: "https://topserver.live/faq"},
  privateserverindex: {hours: 12, source: "https://privateserverindex.com/tos"},
  xtremetop100: {hours: 12, source: "https://www.xtremetop100.com/in.php?site=1132379044"},
  privateserverhub: {monthly: true, source: "https://www.privateserverhub.com/faq"},
  topofmmos: {hours: 24, local: true, source: "https://topofmmos.com/site/474"},
  serverlist101: {hours: 24, source: "https://serverlist101.com/glossary"},
  nostalgic: {utcHours: 12, source: "https://nostalgic.gg/en/docs/vote-rewards"},
  top100arena: {hours: 22, source: "https://www.top100arena.com/faq"},
  rankedprivate: {hours: 24, source: "https://rankedprivateservers.com/"},
  privateserverws: {hours: 24, local: true, source: "https://private-server.ws/index.php?a=in&u=BlackoutWoW"},
  serveurprive: {hours: 1.5, source: "https://serveur-prive.net/foire-aux-questions"},
  voterank: {hours: 12, source: "https://voterank.net/server/blackout-wow-255-wotlk-3-3-5a-custom"},
  mmotopforge: {hours: 12, source: "https://mmotopforge.com/world-of-warcraft/d1567d64-208f-4795-b0a3-a2ce2e0c2614/details"},
  privateservernet: {hours: 1.5, source: "https://private-server.net/en/frequently-asked-questions"},
  privateservers: {utcHours: 24, source: "https://privateservers.com/games/world-of-warcraft/blackout-wow-255"},
  supremetop100: {hours: 12, source: "https://supremetop100.com/faq"},
  mmotop100: {hours: 12, source: "https://mmotop100.com/server/46"},
  rankserveur: {hours: 2, source: "https://rankserveur.com/en/server/world-of-warcraft-blackout-wow-255"},
  gtopservers: {hours: 12, source: "https://gtopservers.com/server/blackout-wow-255-my2yuhle"},
  topprivateservers: {hours: 12, source: "https://topprivateservers.gg/vote/241"},
  topmmo: {hours: 12, source: "https://www.topmmo.online/faq"},
  silkroadtop: {hours: 24, source: "https://silkroadtopservers.com/sitedetails.php?id=437"},
  mutop100: {hours: 12, source: "https://www.mutop100.com/faq"},
  wowservers: {hours: 24, local: true, source: "https://wowservers.net/servers/blackout-wow-custom-wotlk-335-site-url-90931161"},
  arenatop100: {hours: 24, local: true, source: "https://arenatop100.com/details/blackout-wow-255"},
  mmorpgtop: {hours: 24, source: "https://wow.mmorpg.top/server/232"},
};

/** Fixed UTC windows are independent of when in that window the previous click occurred. */
export function nextVoteTime(key: VoteDirectoryKey, latest: Date): Date {
  const rule = voteCooldowns[key];
  if ("hours" in rule) return new Date(latest.getTime() + rule.hours * 3600000);
  if ("utcHours" in rule) {
    const interval = rule.utcHours * 3600000;
    return new Date((Math.floor(latest.getTime() / interval) + 1) * interval);
  }
  return new Date(Date.UTC(latest.getUTCFullYear(), latest.getUTCMonth() + 1, 1));
}
