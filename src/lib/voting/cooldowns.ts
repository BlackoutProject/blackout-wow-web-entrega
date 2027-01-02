import type { VoteReceiptKey } from "./directory";

// The interval starts at the Blackout receipt. Daily limits do not imply a
// midnight UTC reset. Use a full 24 h unless a site supplies a known reset.
type Rule = {source: string; hours: number; local?: true; daily?: true};
export const voteCooldowns: Record<VoteReceiptKey, Rule> = {
  topg: {hours: 6, source: "https://www.topg.org/faq"},
  gtop100: {hours: 24, source: "https://gtop100.com/site/tos"},
  gametop: {hours: 12, source: "https://gametop.gg/faq"},
  ggserverlist: {hours: 24, source: "https://ggserverlist.com/help"},
  gamestop200: {hours: 12, source: "https://www.gamestop200.com/how-it-works"},
  epictop100: {hours: 12, source: "https://epictop100.com/vote/133"},
  x100top: {hours: 12, source: "https://x100top.com/vote-rewards/"},
  topserver: {hours: 12, source: "https://topserver.live/faq"},
  privateserverindex: {hours: 12, source: "https://privateserverindex.com/server/blackout-wow"},
  xtremetop100: {hours: 12, source: "https://www.xtremetop100.com/world-of-warcraft"},
  topofmmos: {hours: 12, source: "https://topofmmos.com/site/474/vote"},
  rankedprivate: {hours: 24, source: "https://rankedprivateservers.com/"},
  privateserverws: {hours: 24, daily: true, local: true, source: "https://private-server.ws/callback-guide/"},
  serveurprive: {hours: 1.5, source: "https://serveur-prive.net/foire-aux-questions"},
  voterank: {hours: 12, source: "https://voterank.net/server/blackout-wow-255-wotlk-3-3-5a-custom"},
  mmotopforge: {hours: 12, source: "https://mmotopforge.com/terms"},
  privateservernet: {hours: 1.5, source: "https://private-server.net/en/frequently-asked-questions"},
  supremetop100: {hours: 12, source: "https://supremetop100.com/faq"},
  mmotop100: {hours: 12, source: "https://mmotop100.com/rules"},
  rankserveur: {hours: 2, source: "https://rankserveur.com/en"},
  gtopservers: {hours: 12, source: "https://gtopservers.com/server/blackout-wow-255-my2yuhle"},
  topprivateservers: {hours: 12, source: "https://topprivateservers.gg/vote/241"},
  topmmo: {hours: 12, source: "https://www.topmmo.online/faq"},
  mutop100: {hours: 12, source: "https://www.mutop100.com/faq"},
  playserverlist: {hours: 24, source: "https://playserverlist.com/en/faq"},
  toppsarena: {hours: 24, source: "https://toppsarena.com/vote/309"},
  topforge: {hours: 12, source: "https://topforge.live/vote/blackout-wow-255"},
  gametoor: {hours: 24, local: true, source: "https://gametoor.com/world-of-warcraft/blackout-wow-25/3313"},
  rankmu: {hours: 12, source: "https://rankmu.com/server/blackout-wow-255"},
  mtop: {hours: 24, local: true, source: "https://mtop.site/page/details/siteid/377291798211361970615"},
  gameservertop: {hours: 12, source: "https://gameservertop.com/en/vote/blackout-wow-255"},
  bestservers: {hours: 24, local: true, source: "https://bestservers.com/documentation"},
  privategameservers: {hours: 12, source: "https://privategameservers.com/faq"},
  etopgames: {hours: 24, local: true, source: "https://www.etopgames.com/details/BlackoutWoW/"},
  elitetop100x: {hours: 12, source: "https://www.elitetop100x.com/vote/2325"},
  silkroadtop: {hours: 12, source: "https://silkroadtopservers.com/"},
  topserverssite: {hours: 24, daily: true, local: true, source: "https://topservers.site/wow/listings/blackout-wow-255"},
  toprealms: {hours: 6, source: "https://toprealms.com/vote/blackout-wow-255"},
  topserversgames: {hours: 12, source: "https://topservers.games/vote/67"},
  gamingtoplist: {hours: 12, source: "https://gamingtoplist.net/vote/13"},
  servertop100: {hours: 12, source: "https://servertop100.com/tos"},
  mmtop200: {hours: 12, source: "https://mmtop200.com/vote/5437"},
  pvperz: {hours: 12, source: "https://pvperz.com/en/wow/server/blackout-wow/vote"},
  warperia: {hours: 24, source: "https://warperia.com/server/blackout-wow-255/overview/"},
  rulocus: {hours: 12, source: "https://www.rulocus.com/faq/"},
  dangertop100: {hours: 12, source: "https://www.dangertop100.com/server/blackout-wow/vote"},
  vtop100: {hours: 12, source: "https://vtop100.com/vote/15675-blackout-wow"},
};

export function nextVoteTime(key: VoteReceiptKey, latest: Date): Date {
  return new Date(latest.getTime() + voteCooldowns[key].hours * 3600000);
}
