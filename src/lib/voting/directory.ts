/** Public Blackout listings. Opening a listing is not proof of an external vote. */
export const voteDirectory = [
  {key:"topg",name:"TopG",url:"https://www.topg.org/wow-private-servers/server-686666"},
  {key:"gtop100",name:"GTop100",url:"https://gtop100.com/World-of-Warcraft/server-106096"},
  {key:"gametop",name:"GameTop.gg",url:"https://gametop.gg/servers/world-of-warcraft/blackout-wow"},
  {key:"ggserverlist",name:"GGServerList",url:"https://ggserverlist.com/wow/server/blackout-wow-custom"},
  {key:"gamestop200",name:"GamesTop200",url:"https://www.gamestop200.com/details/937"},
  {key:"epictop100",name:"EpicTop100",url:"https://epictop100.com/vote/133"},
  {key:"x100top",name:"X100Top",url:"https://x100top.com/server/blackout-wow-custom/"},
  {key:"topserver",name:"TopServer.live",url:"https://topserver.live/blackout-wow-custom-wotlk-335"},
  {key:"privateserverindex",name:"PrivateServerIndex",url:"https://privateserverindex.com/server/blackout-wow"},
  {key:"privateserverhub",name:"PrivateServerHub",url:"https://www.privateserverhub.com/servers/blackout-wow"},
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
