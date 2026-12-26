import "server-only";
import { randomBytes } from "node:crypto";
import { BlobPreconditionFailedError, get, head, put } from "@vercel/blob";
import { monthOptions, rankedEntries, utcMonth, type MonthlyRanking } from "../rankings/protocol";
import { parseClick, voteHistoryNames } from "./clicks";
import { nextVoteTime } from "./cooldowns";
import { voteDirectory, type VoteClickSummary } from "./directory";
import { digest, VoteError } from "./protocol";
import { mysqlVoteStore } from "./mysql-store";
import type { VoterDirectory } from "../rankings/voter-characters";

// Each committed event is worth one coin. Eligibility, balance, history and the
// leaderboard all derive from this same log, with no second write to reconcile.
type Event = [number, string, string];
type Wallet = { alias: string; events: Event[] };
export type Ledger = { version: 1; accounts: Record<string, Wallet>; pendingArchive?: true; archiveThrough?: number };
export type Store = {
  read(path: string): Promise<{ ledger: Ledger; etag: string }>;
  replace(path: string, ledger: Ledger, etag: string): Promise<boolean>;
};
export const votePaths = Array.from({length: 4}, (_, i) => `votes/v1/${i}.json`);

const activeKeys = new Set<string>(voteDirectory.map(site => site.key));

export function validateVoteLedger(ledger: Ledger) {
  if (ledger?.version !== 1 || (ledger.pendingArchive !== undefined && ledger.pendingArchive !== true) ||
      (ledger.archiveThrough !== undefined && (!Number.isSafeInteger(ledger.archiveThrough) || ledger.archiveThrough < 0)) ||
      !ledger.accounts || typeof ledger.accounts !== "object" || Array.isArray(ledger.accounts))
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

// A compressed HTTP response can have a weak validator. Only use the strong
// version for conditional writes, and never attach a newer tag to older data.
export async function writeVersion(etag: string, metadata: () => Promise<{ etag: string }>) {
  if (!etag) throw new VoteError("invalid_ledger", 503);
  if (!etag.startsWith("W/")) return etag;
  const { etag: original } = await metadata();
  return original && !original.startsWith("W/") && etag === "W/" + original ? original : null;
}

export function privateStore(storeId: string): Store {
  const options = { access: "private" as const, storeId };
  return {
    async read(path) {
      const result = await get(path, { ...options, useCache: false, abortSignal: AbortSignal.timeout(3500),
        headers: { "accept-encoding": "identity" } });
      // Missing data must never silently become a new zero balance.
      if (!result || result.statusCode !== 200 || !result.blob.etag) throw new VoteError("not_ready", 503);
      return { ledger: validateVoteLedger(await new Response(result.stream).json()), etag: result.blob.etag };
    },
    async replace(path, ledger, etag) {
      const version = await writeVersion(etag, () => head(path, { storeId }));
      if (!version) return false;
      try {
        await put(path, JSON.stringify(ledger), { ...options, contentType: "application/json",
          addRandomSuffix: false, allowOverwrite: true, ifMatch: version });
        return true;
      } catch (error) {
        if (error instanceof BlobPreconditionFailedError) return false;
        throw error;
      }
    },
  };
}

function summary(wallet: Wallet | undefined, now: Date, pending = false): VoteClickSummary {
  const events = wallet?.events ?? [];
  const latest = new Map<string, number>();
  for (let i = events.length - 1; i >= 0 && latest.size < voteDirectory.length; i--) {
    const [at, key] = events[i];
    if (!latest.has(key) && activeKeys.has(key)) latest.set(key, at);
  }
  return {
    ...(pending ? { balance: null, pendingCount: events.length } : { balance: String(events.length), alias: wallet?.alias }),
    serverNow: now.toISOString(),
    history: pending ? [] : events.slice(-20).reverse().map(([at, key], index) => ({
      id: String(events.length - index), provider: voteHistoryNames.get(key)!,
      at: new Date(at).toISOString(), points: 1,
    })),
    providers: voteDirectory.map(({key}) => {
      const last = latest.get(key);
      const next = last === undefined ? null : nextVoteTime(key, new Date(last));
      return { key, nextVoteAt: next && next > now ? next.toISOString() : null };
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
      return summary(ledger.accounts[key], clock(), ledger.pendingArchive);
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
          return { ...summary(wallet, now, ledger.pendingArchive), credited: false,
            code: ledger.pendingArchive ? "queued" : "already_recorded", url: provider.url };
        }
        const latest = wallet.events.findLast(event => event[1] === provider.key);
        if (latest && nextVoteTime(provider.key, new Date(latest[0])) > now)
          return { ...summary(wallet, now, ledger.pendingArchive), credited: false, code: "cooldown" };
        wallet.events.push([now.getTime(), provider.key, requestId]);
        if (await store.replace(path, ledger, etag))
          return { ...summary(wallet, now, ledger.pendingArchive), credited: !ledger.pendingArchive,
            code: ledger.pendingArchive ? "queued" : "credited", url: provider.url };
        // A different request won. Re-read and recheck idempotency and cooldown.
        await new Promise(resolve => setTimeout(resolve, 25 + Math.random() * 75));
      }
      throw new VoteError("busy", 503);
    },
    async ranking(month: string, resolve?: (keys: string[]) => Promise<VoterDirectory>,
      eligible?: (key: string) => boolean): Promise<MonthlyRanking> {
      const now = clock();
      const shards = await Promise.all(votePaths.map(path => store.read(path)));
      // The queue contains real, server-timestamped clicks but not yet confirmed
      // coins. Show only post-cutover activity until ALL partitions reconcile.
      const partial = shards.some(({ledger}) => ledger.pendingArchive);
      let firstClick = Infinity, latestClick = 0;
      const rows: { name: string; score: number; key: string }[] = [];
      let first = utcMonth(now);
      for (const { ledger } of shards) {
        const cutoff = partial && !ledger.pendingArchive ? ledger.archiveThrough ?? Infinity : 0;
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
      // differently, drop an account, or multiply its coins across characters.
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
          trackingSince: Number.isFinite(firstClick) ? new Date(firstClick).toISOString() : null,
          lastRecordedAt: latestClick ? new Date(latestClick).toISOString() : null }
          : { state: "ready", trackingSince: null, lastRecordedAt: total ? now.toISOString() : null }) };
    },
  };
}

// Explicit project-specific configuration. Never fall back to another ledger on an I/O failure.
export function configuredWebLedger() {
  const id = process.env.BLACKOUT_VOTES_STORE_ID;
  if (!id) return null;
  if (process.env.VERCEL_ENV !== "production" || process.env.VOTE_CLICKS_ENABLED === "true")
    throw new VoteError("not_ready", 503);
  return webLedger(mysqlVoteStore(privateStore(id), votePaths, validateVoteLedger));
}
