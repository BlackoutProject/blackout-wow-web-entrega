import "server-only";
import { randomBytes } from "node:crypto";
import { get } from "@vercel/blob";
import { monthOptions, rankedEntries, utcMonth, type MonthlyRanking } from "../rankings/protocol";
import { parseClick, voteHistoryNames } from "./clicks";
import { nextVoteTime } from "./cooldowns";
import { voteDirectory, type VoteClickSummary, type VoteDirectoryKey } from "./directory";
import { digest, VoteError } from "./protocol";
import { mysqlVoteStore, type DeferRecovery } from "./mysql-store";
import type { VoterDirectory } from "../rankings/voter-characters";

// Each committed event is worth one coin. Eligibility, balance, history and the
// leaderboard all derive from this same log, with no second write to reconcile.
type Event = [number, string, string];
type Wallet = { alias: string; events: Event[] };
// A frozen set of recipients, independent of votes. Signing up later cannot
// earn a gift. A restored balance is a floor at issuance, never a second gift.
type Award = { version: 1; issuedAt: number; amounts: Record<string, number>; openingGiftAt?: number };
export type Ledger = { version: 1; accounts: Record<string, Wallet>; pendingArchive?: true; queueSince?: number; archiveThrough?: number; award?: Award };
export type Store = {
  read(path: string): Promise<{ ledger: Ledger; etag: string }>;
  replace(path: string, ledger: Ledger, etag: string): Promise<boolean>;
};
export const votePaths = Array.from({length: 4}, (_, i) => `votes/v1/${i}.json`);

const activeKeys = new Set<string>(voteDirectory.map(site => site.key));

export function validateVoteLedger(ledger: Ledger) {
  if (ledger?.version !== 1 || (ledger.pendingArchive !== undefined && ledger.pendingArchive !== true) ||
      (ledger.queueSince !== undefined && (!ledger.pendingArchive || !Number.isSafeInteger(ledger.queueSince) || ledger.queueSince <= 0)) ||
      (ledger.archiveThrough !== undefined && (!Number.isSafeInteger(ledger.archiveThrough) || ledger.archiveThrough < 0)) ||
      !ledger.accounts || typeof ledger.accounts !== "object" || Array.isArray(ledger.accounts))
    throw new VoteError("invalid_ledger", 503);
  const award = ledger.award;
  if (award !== undefined && (award?.version !== 1 || !Number.isSafeInteger(award.issuedAt) ||
      award.issuedAt <= 0 || (award.openingGiftAt !== undefined &&
        (!Number.isSafeInteger(award.openingGiftAt) || award.openingGiftAt < award.issuedAt)) ||
      !award.amounts || typeof award.amounts !== "object" || Array.isArray(award.amounts) ||
      !Object.keys(award.amounts).length || Object.entries(award.amounts).some(([key,points]) =>
        !/^[0-9a-f]{64}$/.test(key) || ![100,150,190,210,230].includes(points))))
    throw new VoteError("invalid_ledger", 503);
  for (const [key, wallet] of Object.entries(ledger.accounts)) {
    if (!/^[0-9a-f]{64}$/.test(key) || !/^VC-[A-F0-9]{10}$/.test(wallet?.alias) || !Array.isArray(wallet.events))
      throw new VoteError("invalid_ledger", 503);
    for (const event of wallet.events) {
      if (!Array.isArray(event) || event.length !== 3 || !Number.isSafeInteger(event[0]) || event[0] <= 0 ||
        !voteHistoryNames.has(event[1]) || !/^[0-9a-f-]{36}$/.test(event[2]))
        throw new VoteError("invalid_ledger", 503);
    }
  }
  return ledger;
}

// All four files in Blackout's frozen archive were populated at cutover.
// The web app can read them but has no operation to overwrite any of them.
export function privateStore(storeId: string): Pick<Store, "read"> {
  const options = { access: "private" as const, storeId };
  return {
    async read(path) {
      const result = await get(path, { ...options, useCache: false, abortSignal: AbortSignal.timeout(3500),
        headers: { "accept-encoding": "identity" } });
      // Missing data must never silently become a new zero balance.
      if (!result || result.statusCode !== 200 || !result.blob.etag) throw new VoteError("not_ready", 503);
      const ledger = validateVoteLedger(await new Response(result.stream).json());
      if (!Object.values(ledger.accounts).some(wallet => wallet.events.length)) throw new VoteError("not_ready", 503);
      return { ledger, etag: result.blob.etag };
    },
  };
}

// An old receipt cannot still be on cooldown one full site interval after
// the archive froze. Judge each click at its original time, never at refresh.
function needsArchive(ledger: Ledger, at: number, key: string) {
  return !!ledger.pendingArchive && !ledger.award && (!ledger.queueSince || !activeKeys.has(key) ||
    at < nextVoteTime(key as VoteDirectoryKey, new Date(ledger.queueSince)).getTime());
}

// Private wallet only. Recovery can replace part
// of the opening credit with receipts. The extra gift is always separate.
function credits(ledger: Ledger, accountKey: string, events: Event[]) {
  const award = ledger.award;
  const amount = award?.amounts[accountKey];
  const opening = award && amount && amount !== 100;
  const previous = opening ? events.filter(([at]) => at <= award.issuedAt).length : 0;
  const giftAt = opening && award.openingGiftAt;
  const adjustment = Math.max(0, (amount ?? 0) - previous);
  return { award, amount, opening, giftAt, adjustment,
    balance: events.length + adjustment + (giftAt ? 100 : 0) };
}

function summary(accountKey: string, now: Date, ledger: Ledger): VoteClickSummary {
  const wallet = ledger.accounts[accountKey];
  const events = wallet?.events ?? [];
  const pending = ledger.pendingArchive && !ledger.award;
  const {award, amount, opening, giftAt, balance} = credits(ledger, accountKey, events);
  const pendingCount = pending ? events.filter(([at,key]) => needsArchive(ledger,at,key)).length : 0;
  const history = events.slice(-20).reverse().map(([at, key], index) => ({
    id: String(events.length - index), provider: voteHistoryNames.get(key)!,
    at: new Date(at).toISOString(), points: 1 as const,
  }));
  const latest = new Map<string, number>();
  for (let i = events.length - 1; i >= 0 && latest.size < voteDirectory.length; i--) {
    const [at, key] = events[i];
    if (!latest.has(key) && activeKeys.has(key)) latest.set(key, at);
  }
  return {
    ...(pending ? {
      balance: null, pendingCount, recentBalance: String(events.length - pendingCount),
      recentHistory: history.map((row,index) => {
        const [at,key] = events[events.length - 1 - index];
        return {...row, pending: needsArchive(ledger,at,key)};
      }),
    } : { balance: String(balance), alias: wallet?.alias }),
    ...(award && amount ? { award: {
      kind: opening ? "opening" as const : "gift" as const, points: amount, at: new Date(award.issuedAt).toISOString(),
      ...(giftAt ? {giftAt: new Date(giftAt).toISOString()} : {}),
    } } : {}),
    serverNow: now.toISOString(),
    history: pending ? [] : history,
    providers: voteDirectory.map(({key}) => {
      const last = latest.get(key);
      const next = last === undefined ? null : nextVoteTime(key, new Date(last));
      return { key, nextVoteAt: next && next > now ? next.toISOString() : null,
        ...(pending ? {pending: last !== undefined && needsArchive(ledger,last,key)} : {}) };
    }),
  };
}

export function webLedger(store: Store, clock = () => new Date()) {
  function address(accountId: string) {
    const hash = digest("blackout-web-v1:" + accountId);
    return { path: votePaths[hash[0] % votePaths.length], key: hash.toString("hex") };
  }
  return {
    async balance(accountId: string) {
      const { path, key } = address(accountId);
      const { ledger } = await store.read(path);
      return summary(key, clock(), ledger);
    },
    async credit(accountId: string, body: unknown) {
      const { provider, requestId } = parseClick(body);
      const { path, key } = address(accountId);
      for (let attempt = 0; attempt < 5; attempt++) {
        const { ledger, etag } = await store.read(path);
        const wallet = ledger.accounts[key] ??= { alias: "VC-" + randomBytes(5).toString("hex").toUpperCase(), events: [] };
        const now = clock();
        const existing = wallet.events.find(event => event[2] === requestId);
        if (existing) {
          if (existing[1] !== provider.key) throw new VoteError("conflicting_click", 409);
          return { ...summary(key, now, ledger), credited: false,
            code: needsArchive(ledger,existing[0],provider.key) ? "queued" : "already_recorded", url: provider.url };
        }
        const latest = wallet.events.findLast(event => event[1] === provider.key);
        if (latest && nextVoteTime(provider.key, new Date(latest[0])) > now)
          return { ...summary(key, now, ledger), credited: false, code: "cooldown" };
        wallet.events.push([now.getTime(), provider.key, requestId]);
        if (await store.replace(path, ledger, etag)) {
          const queued = needsArchive(ledger,now.getTime(),provider.key);
          return { ...summary(key, now, ledger), credited: !queued,
            code: queued ? "queued" : "credited", url: provider.url };
        }
        // A different request won. Re-read and recheck idempotency and cooldown.
        await new Promise(resolve => setTimeout(resolve, 25 + Math.random() * 75));
      }
      throw new VoteError("busy", 503);
    },
    async ranking(month: string, resolve?: (keys: string[]) => Promise<VoterDirectory>,
      eligible?: (key: string) => boolean): Promise<MonthlyRanking> {
      const now = clock();
      const shards = await Promise.all(votePaths.map(path => store.read(path)));
      // The missing archive affects only periods overlapping or preceding the
      // cutover. Gifts and opening balances never produce voting receipts.
      const pending = shards.filter(({ledger}) => ledger.pendingArchive);
      const start = pending.length && pending.every(({ledger}) => ledger.queueSince)
        ? new Date(Math.max(...pending.map(({ledger}) => ledger.queueSince!))) : null;
      const partial = pending.length > 0 && (month === "total" || !start || month <= utcMonth(start));
      let firstClick = Infinity, latestClick = 0;
      const rows: { name: string; score: number; key: string }[] = [];
      let first = utcMonth(now);
      for (const { ledger } of shards) {
        const cutoff = pending.length && !ledger.pendingArchive ? ledger.archiveThrough ?? Infinity : 0;
        for (const [key, { alias, events }] of Object.entries(ledger.accounts)) {
          // The private accounting audit includes all receipts. The published board
          // excludes staff before calculating months, aliases, prizes or positions.
          if (eligible && !eligible(key)) continue;
          let score = 0;
          for (const [at] of events) {
            if (at <= cutoff || at > now.getTime()) continue;
            const recorded = utcMonth(new Date(at));
            if (month === "total" || recorded === month) {
              score++;
              firstClick = Math.min(firstClick, at);
              latestClick = Math.max(latestClick, at);
            }
            if (recorded < first) first = recorded;
          }
          if (score) rows.push({ name: alias, score, key });
        }
      }
      rows.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
      // Resolve only the winners, after sorting. A name change cannot break a tie
      // differently, drop an account, or multiply its votes across characters.
      const entries = rankedEntries(rows);
      let voterRoster: MonthlyRanking["voterRoster"];
      if (resolve && entries.length) {
        const directory = await resolve(rows.slice(0, entries.length).map(row => row.key)).catch(() => null);
        voterRoster = directory?.source ?? "unavailable";
        const used = new Set<string>();
        entries.forEach((entry, index) => {
          const profile = directory?.profiles.get(rows[index].key);
          if (!profile || !profile.name || !/^[1-9]\d{0,9}$/.test(profile.guid) || used.has(profile.guid)) return;
          used.add(profile.guid);
          entry.alias = rows[index].name;
          entry.guid = profile.guid;
          entry.name = profile.name;
          entry.classId = profile.class_id;
        });
      }
      const total = month === "total", period = total ? utcMonth(now) : month;
      return { metric: "votes", month: period, months: monthOptions(first, period, now), entries, voterRoster, groupBy: "account",
        coverage: total ? "lifetime" : "account_clicks", fetchedAt: now.toISOString(),
        ...(partial ? { voteArchivePending: true, state: "partial",
          voteCoverageStart: start?.toISOString(),
          trackingSince: Number.isFinite(firstClick) ? new Date(firstClick).toISOString() : null,
          lastRecordedAt: latestClick ? new Date(latestClick).toISOString() : null }
          : { state: "ready", trackingSince: null, lastRecordedAt: total ? now.toISOString() : null }) };
    },
  };
}

// Explicit project-specific configuration. Never fall back to another ledger on an I/O failure.
export function configuredWebLedger(deferRecovery?: DeferRecovery) {
  const id = process.env.BLACKOUT_VOTES_STORE_ID;
  // The old store identifier is only for a possible archive recovery. Losing it
  // must never switch Blackout back to reading the pre-migration click table.
  const liveSQL = process.env.VERCEL_ENV === "production" && process.env.ARMORY_ENABLED === "true"
    && process.env.VOTE_CLICKS_ENABLED !== "true";
  if (!id && !liveSQL) return null;
  if (process.env.VERCEL_ENV !== "production" || process.env.VOTE_CLICKS_ENABLED === "true")
    throw new VoteError("not_ready", 503);
  const archive = id ? privateStore(id) : { read: async () => { throw new VoteError("not_ready", 503); } };
  return webLedger(mysqlVoteStore(archive, votePaths, validateVoteLedger, undefined, undefined, Date.now,
    { deferRecovery: id ? deferRecovery : undefined }));
}
