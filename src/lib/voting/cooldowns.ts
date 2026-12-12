import type { VoteDirectoryKey } from "./directory";

type Rule = {hours: number; source: string} | {monthly: true; source: string};
/** Official published rules checked 2026-12-12. No external vote is submitted here. */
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
  privateserverhub: {monthly: true, source: "https://www.privateserverhub.com/faq"},
};

/** The web ledger uses UTC for its monthly reset; the provider only publishes the day. */
export function nextVoteTime(key: VoteDirectoryKey, latest: Date): Date {
  const rule = voteCooldowns[key];
  return "hours" in rule ? new Date(latest.getTime() + rule.hours * 3600000) :
    new Date(Date.UTC(latest.getUTCFullYear(), latest.getUTCMonth() + 1, 1));
}
