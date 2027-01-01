import "server-only";
import { december2026Podium as votePodium } from "./monthly-podium";
import { VoteError } from "./protocol";

// The existing SQL mailbox counts one element per spendable token. Prize units
// are a separate, non-clickable receipt type. They never enter a site's cooldown,
// a vote tally or the vote history. Show a single award for the entire batch.
const kinds = new Map<string, typeof votePodium.winners[number]>(votePodium.winners.map(row => [
  "prize:" + votePodium.month + ":" + row.rank, row,
] as const));
export function isPrize(kind: string) { return kinds.has(kind); }
export function prizeKind(rank: number) {
  const kind = "prize:" + votePodium.month + ":" + rank;
  if (!isPrize(kind)) throw new VoteError("invalid_ledger", 503);
  return kind;
}
export function prizeReceipt(events: [number,string,string][]) {
  let kind: string | undefined, timestamp = 0;
  const ids = new Set<string>();
  for (const [at, type, id] of events) {
    if (!isPrize(type)) continue;
    if (kind && (type !== kind || at !== timestamp || ids.has(id))) throw new VoteError("invalid_ledger",503);
    kind = type; timestamp = at; ids.add(id);
  }
  if (!kind) return;
  const prize = kinds.get(kind)!;
  if (ids.size !== prize.tokens || timestamp < Date.UTC(2027,0,1) || !Number.isFinite(new Date(timestamp).getTime()))
    throw new VoteError("invalid_ledger",503);
  return { month: votePodium.month, rank: prize.rank, points: prize.tokens, at: new Date(timestamp).toISOString() };
}
