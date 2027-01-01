import "server-only";
import { randomBytes } from "node:crypto";
import { get } from "@vercel/blob";
import { monthOptions, rankedEntries, utcMonth, type MonthlyRanking } from "../rankings/protocol";
import { parseClick, voteHistoryNames } from "./clicks";
import { isPrize, prizeReceipt } from "./prize-receipts";
import { nextVoteTime } from "./cooldowns";
import { voteDirectory, type VoteClickSummary, type VoteDirectoryKey } from "./directory";
import { digest, VoteError } from "./protocol";
import { mysqlVoteStore, type DeferRecovery } from "./mysql-store";
import type { VoterCandidate, VoterDirectory } from "../rankings/voter-characters";

// Each committed event is worth one coin. Eligibility, balance, history and the
// leaderboard all derive from this same log, with no second write to reconcile.
type Event = [number, string, string];
type Wallet = { alias: string; events: Event[] };
// A frozen set of recipients, independent of votes. Signing up later cannot
// earn a gift. A restored balance is a floor at issuance, never a second gift.
type Award = { version: 1; issuedAt: number; amounts: Record<string, number>; openingGiftAt?: number };
type ShortLink = { sealed: string; expires: number };
export type Ledger = { version: 1; accounts: Record<string, Wallet>; pendingArchive?: true; queueSince?: number; archiveThrough?: number; award?: Award;
  shortLinks?: Record<string, ShortLink> };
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
        (!voteHistoryNames.has(event[1]) && !isPrize(event[1])) || !/^[0-9a-f-]{36}$/.test(event[2]))
        throw new VoteError("invalid_ledger", 503);
    }
    if (prizeReceipt(wallet.events) && !award) throw new VoteError("invalid_ledger", 503);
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

// The wallet and both public periods use the same opening adjustment.
// Recovered receipts offset it. The extra gift is always separate.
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
  const prize = prizeReceipt(events);
  const votes = prize ? events.filter(([,type]) => !isPrize(type)) : events;
  const history = votes.slice(-20).reverse().map(([at, key], index) => ({
    id: String(votes.length - index), provider: voteHistoryNames.get(key)!,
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
    } : { balance: String(balance), alias: wallet?.alias, ...(prize ? { prize } : {}) }),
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
  // Only for sites with a short username field. Store the encrypted attempt,
  // never an account number, separately from balances and ranking events.
  function reference(path: string, sealed: string) {
    return votePaths.indexOf(path).toString() + digest(sealed).toString("hex").slice(0,31);
  }
  // An invalid optional link must never prevent balance reads or coin writes.
  function validLinks(ledger: Ledger) {
    const links = ledger.shortLinks ?? {};
    if (typeof links !== "object" || Array.isArray(links) || Object.entries(links).some(([id,item]) =>
      !/^[0-9a-f]{64}$/.test(id) || !/^[0-9a-f]{72}$/.test(item?.sealed) || !Number.isSafeInteger(item?.expires)))
      throw new VoteError("not_ready",503);
    return links;
  }
  return {
    async shortLink(accountId: string, scope: string, sealed: string, expires: number) {
      const {path,key} = address(accountId);
      const id = digest(scope+":"+key).toString("hex");
      for (let i = 0; i < 5; i++) {
        const {ledger,etag} = await store.read(path);
        const now = clock().getTime();
        const links = validLinks(ledger);
        ledger.shortLinks = links;
        for (const [k,v] of Object.entries(links)) if (v.expires <= now) delete links[k];
        const old = links[id];
        if (old && old.expires > now + 60000) return {token:reference(path,old.sealed),expires:old.expires};
        links[id] = {sealed,expires};
        if (await store.replace(path,ledger,etag)) return {token:reference(path,sealed),expires};
      }
      throw new VoteError("busy",503);
    },
    async resolveLink(token: string) {
      if (!/^[0-3][a-f0-9]{31}$/.test(token)) return null;
      const path = votePaths[Number(token[0])];
      const {ledger} = await store.read(path);
      const now = clock().getTime();
      return Object.values(validLinks(ledger)).find(v =>
        v.expires > now && reference(path,v.sealed) === token)?.sealed ?? null;
    },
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
    async ranking(month: string, resolve?: (ranked: VoterCandidate[]) => Promise<VoterDirectory>,
      eligible?: (key: string) => boolean, basis: "receipts" | "credits" = "receipts"): Promise<MonthlyRanking> {
      if (basis === "credits" && (!resolve || !eligible)) throw new VoteError("not_ready", 503);
      const now = clock();
      const shards = await Promise.all(votePaths.map(path => store.read(path)));
      // Private receipt audits keep counting raw clicks. Public standings also
      // count each allocation on its own UTC date, including non-voting players.
      const points = basis === "credits" && shards.some(({ledger}) => ledger.award);
      if (points && shards.some(({ledger}) => !ledger.award)) throw new VoteError("invalid_ledger", 503);
      // The missing archive affects only periods overlapping or preceding the
      // cutover. Gifts and opening balances never produce voting receipts.
      const pending = shards.filter(({ledger}) => ledger.pendingArchive);
      const start = pending.length && pending.every(({ledger}) => ledger.queueSince)
        ? new Date(Math.max(...pending.map(({ledger}) => ledger.queueSince!))) : null;
      const partial = pending.length > 0 && (month === "total" || !start || month <= utcMonth(start));
      let firstCredit = Infinity, latestCredit = 0;
      const rows: { name: string; score: number; key: string }[] = [];
      let first = utcMonth(now);
      for (const { ledger } of shards) {
        const cutoff = !points && pending.length && !ledger.pendingArchive ? ledger.archiveThrough ?? Infinity : 0;
        const keys = new Set(Object.keys(ledger.accounts));
        if (points) for (const key of Object.keys(ledger.award!.amounts)) keys.add(key);
        for (const key of keys) {
          // The private accounting audit includes all receipts. The published board
          // excludes staff before calculating months, aliases, prizes or positions.
          if (eligible && !eligible(key)) continue;
          const wallet = ledger.accounts[key];
          const events = wallet?.events ?? [];
          let score = 0;
          function add(at: number, amount: number) {
            if (!amount || at > now.getTime()) return;
            const recorded = utcMonth(new Date(at));
            if (month === "total" || recorded === month) {
              score += amount;
              firstCredit = Math.min(firstCredit, at);
              latestCredit = Math.max(latestCredit, at);
            }
            if (recorded < first) first = recorded;
          }
          if (points && ledger.award) {
            const { adjustment, giftAt } = credits(ledger, key, events);
            add(ledger.award.issuedAt, adjustment);
            if (giftAt) add(giftAt, 100);
          }
          for (const [at, kind] of events) {
            if (at <= cutoff) continue;
            // Payouts add to lifetime credits only. Monthly scores and raw
            // voting receipts continue to count actual voting activity.
            if (isPrize(kind) && !(points && month === "total")) continue;
            add(at, 1);
          }
          if (score) rows.push({ name: wallet?.alias ?? "", score, key });
        }
      }
      rows.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name) || a.key.localeCompare(b.key));
      // Only private receipt audits run without a roster. Never fall back to
      // anonymous wallets on a public lookup failure or cut off valid runners-up.
      const directory = resolve && rows.length ? await resolve(rows.map(({key, score}) => ({key, score}))) : null;
      if (resolve && rows.length && !directory) throw new VoteError("not_ready", 503);
      const voterRoster = directory?.source;
      const used = new Set<string>();
      const entries = directory ? rankedEntries(rows.flatMap(({key, score}) => {
        const profile = directory.profiles.get(key);
        if (!profile?.name.trim() || !/^[1-9]\d{0,9}$/.test(profile.guid) || used.has(profile.guid)) return [];
        used.add(profile.guid);
        return [{ ...profile, score }];
      }).sort((a,b) => b.score - a.score || Number(a.guid) - Number(b.guid))) : rankedEntries(rows);
      const total = month === "total", period = total ? utcMonth(now) : month;
      return { metric: "votes", month: period, months: monthOptions(first, period, now), entries, voterRoster, groupBy: "account",
        ...(points ? { voteBasis: "credits" as const } : {}),
        coverage: total ? "lifetime" : "account_clicks", fetchedAt: now.toISOString(),
        ...(partial ? { voteArchivePending: true, state: "partial",
          voteCoverageStart: start?.toISOString(),
          trackingSince: Number.isFinite(firstCredit) ? new Date(firstCredit).toISOString() : null,
          lastRecordedAt: latestCredit ? new Date(latestCredit).toISOString() : null }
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
