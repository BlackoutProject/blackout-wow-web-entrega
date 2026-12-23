import type { VoteDirectoryKey } from "./directory";

// The player link never carries a private credential. A per-attempt opaque
// identifier links the provider's notification to the right Blackout wallet.
export const connectionOptions = {
  topg: { mode:"url", panel:"https://www.topg.org/login", field:"Edit → Postback URL" },
  gtop100: { mode:"key", panel:"https://gtop100.com/myaccount/editaccount", field:"Reward Voters → Pingback URL" },
  gametop: { mode:"listing", panel:"https://gametop.gg/login", field:"My Servers → Website Callback" },
  ggserverlist: { mode:"url", panel:"https://ggserverlist.com/login", field:"Vote Rewards → Postback URL" },
  gamestop200: { mode:"api", panel:"https://www.gamestop200.com/api", field:"937" },
  topserver: { mode:"url", panel:"https://topserver.live/admin/login", field:"Callback URL · reward" },
  privateserverhub: { mode:"support", panel:"https://www.privateserverhub.com/faq", field:"Small Server of the Month" },
  epictop100: { mode:"url", panel:"https://epictop100.com/login", field:"UCP → Postback URL" },
  x100top: { mode:"signed", panel:"https://x100top.com/vote-rewards/", field:"My servers → API" },
  privateserverindex: { mode:"listing", panel:"https://privateserverindex.com/login", field:"Vote callback → Callback URL" },
  xtremetop100: { mode:"url", panel:"https://www.xtremetop100.com/edit_login", field:"Edit Account → Postback URL" },
} as const satisfies Record<VoteDirectoryKey, { mode:string; panel:string; field:string }>;

export type ConnectionState = {
  key: VoteDirectoryKey;
  status: "live" | "configured" | "pilot" | "off" | "support";
  verifiedAt?: number;
  managed: boolean;
  generation?: string;
};
