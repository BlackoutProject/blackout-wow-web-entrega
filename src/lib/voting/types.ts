export type VoteSummary = {
  balance: string;
  providers: { key: string; name: string; status: "available" | "waiting" | "unavailable"; nextVoteAt: string | null }[];
  history: { id: string; provider: string; at: string; points: number }[];
};

export type VoteProviderConfig = {
  key: string;
  mode: "gametop" | "postback" | "gtop100" | "psi" | "lookup" | "x100top" | "topserver";
  voteUrl: string;
  secret: string;
  secretHash?: string;
  generation?: string;
  serverId?: string;
  minimumCooldown: number;
};

export type VerifiedVote = {
  token: string;
  eventId: string;
  votedAt: Date | null;
};
