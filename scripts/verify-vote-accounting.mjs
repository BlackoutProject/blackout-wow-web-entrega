import { votePaths, webLedger } from "../src/lib/voting/web-ledger.ts";
import { isPrize } from "../src/lib/voting/prize-receipts.ts";

// Reuse the four private reads performed at build time. Never log wallets,
// events, account IDs or rankings. A concurrent click belongs to the next read.
export async function verifyVoteAccounting(store, clock = () => new Date()) {
  const snapshot = new Map(await Promise.all(votePaths.map(async path => [path, await store.read(path)])));
  if ([...snapshot.values()].some(({ledger}) => ledger.pendingArchive))
    throw Error("Vote history pending reconciliation");
  const now = clock();
  const frozen = webLedger({
    read: async path => snapshot.get(path),
    replace: async () => { throw Error("Read-only verification"); },
  }, () => now);
  const periods = new Map([[now.toISOString().slice(0, 7), []], ["total", []]]);
  for (const [path, {ledger}] of snapshot) {
    for (const [key, wallet] of Object.entries(ledger.accounts)) {
      if (votePaths[parseInt(key.slice(0, 2), 16) % votePaths.length] !== path)
        throw Error("Misplaced vote wallet");
      const receipts = new Set(), monthly = new Map();
      for (const [time, kind, receipt] of wallet.events) {
        if (receipts.has(receipt)) throw Error("Repeated vote receipt");
        receipts.add(receipt);
        if (time > now.getTime() || isPrize(kind)) continue;
        monthly.set("total", (monthly.get("total") ?? 0) + 1);
        const month = new Date(time).toISOString().slice(0, 7);
        monthly.set(month, (monthly.get(month) ?? 0) + 1);
      }
      for (const [month, score] of monthly) {
        if (!periods.has(month)) periods.set(month, []);
        periods.get(month).push({alias:wallet.alias, score});
      }
    }
  }
  for (const [month, totals] of periods) {
    const expected = totals.sort((a,b) => b.score - a.score || a.alias.localeCompare(b.alias)).slice(0, 10);
    const {entries} = await frozen.ranking(month);
    if (expected.length !== entries.length || expected.some(({alias, score}, i) =>
      entries[i].rank !== i + 1 || entries[i].name !== alias || entries[i].score !== String(score)))
      throw Error("Vote totals do not match standings");
  }
}
