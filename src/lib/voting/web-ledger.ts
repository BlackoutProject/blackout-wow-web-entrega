import "server-only";
import { randomBytes } from "node:crypto";
import { BlobPreconditionFailedError, get, head, put } from "@vercel/blob";
import { monthOptions, rankedEntries, utcMonth, type MonthlyRanking } from "../rankings/protocol";
import { configuredSites, editConnection, overview, type Connections } from "./connections";
import { x100Polling, x100Proof } from "./x100top";
import { gamesTopProof } from "./gamestop200";
import type { VerifiedVote, VoteProviderConfig } from "./types";
import { nextVoteTime } from "./cooldowns";
import { voteDirectory, type VoteClickSummary, type VoteDirectoryKey } from "./directory";
import { digest, validProviders, trackingToken, voteLink, VoteError } from "./protocol";
import type { VoterDirectory } from "../rankings/voter-characters";

// Each committed event is worth one coin. Eligibility, balance, history and the
// leaderboard all derive from this same log, with no second write to reconcile.
type Event = [number, VoteDirectoryKey, string];
const lifetime = 30 * 60 * 1000;
type Attempt = { token: string; created: number; network?: string; generation?: string };
type Wallet = { verified?: Partial<Record<VoteDirectoryKey,string>>; alias: string; events: Event[]; pending?: Partial<Record<VoteDirectoryKey, Attempt>> };
type Ledger = {
  version: 1;
  accounts: Record<string, Wallet>;
  connections?: Connections;
  // A short-lived reservation binds an IP-only directory to a single wallet.
  reservations?: Record<string, { owner: string; until: number }>;
  proofs?: Record<string, { token: string; until: number }>;
};
type Settings = Record<string, VoteProviderConfig>;
function settings(): Settings {
  const configs = validProviders(process.env.VOTING_PROVIDERS_JSON);
  const lookup = x100Polling(process.env.X100TOP_VOTE_KEY);
  if (!configs.x100top && lookup) configs.x100top = lookup;
  return configs;
}
function eventReceipt(key: string, eventId: string) {
  const id = digest("confirmed:" + key + ":" + eventId).toString("hex");
  return [id.slice(0,8), id.slice(8,12), id.slice(12,16), id.slice(16,20), id.slice(20,32)].join("-");
}
type Store = {
  read(path: string): Promise<{ ledger: Ledger; etag: string }>;
  replace(path: string, ledger: Ledger, etag: string): Promise<boolean>;
};
export const votePaths = Array.from({length: 4}, (_, i) => `votes/v1/${i}.json`);

function validate(ledger: Ledger) {
  if (ledger?.version !== 1 || !ledger.accounts || typeof ledger.accounts !== "object" || Array.isArray(ledger.accounts))
    throw new VoteError("invalid_ledger", 503);
  for (const [key, wallet] of Object.entries(ledger.accounts)) {
    if (!/^[0-9a-f]{64}$/.test(key) || !/^VC-[A-F0-9]{10}$/.test(wallet?.alias) || !Array.isArray(wallet.events))
      throw new VoteError("invalid_ledger", 503);
    for (const [provider, pending] of Object.entries(wallet.pending ?? {})) {
      if (!voteDirectory.some(site => site.key === provider) || !/^[0-3][a-f0-9]{23}$/.test(pending?.token) ||
          !Number.isSafeInteger(pending.created) || (provider === "gamestop200" && !/^[a-f0-9]{64}$/.test(pending.network ?? "")))
        throw new VoteError("invalid_ledger", 503);
    }
    for (const event of wallet.events) {
      if (!Array.isArray(event) || event.length !== 3 || !Number.isSafeInteger(event[0]) || event[0] <= 0 ||
        !voteDirectory.some(site => site.key === event[1]) || !/^[0-9a-f-]{36}$/.test(event[2]))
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
      const result = await get(path, { ...options, useCache: false, headers: { "accept-encoding": "identity" } });
      // Missing data must never silently become a new zero balance.
      if (!result || result.statusCode !== 200 || !result.blob.etag) throw new VoteError("not_ready", 503);
      return { ledger: validate(await new Response(result.stream).json()), etag: result.blob.etag };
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

function summary(wallet: Wallet | undefined, now: Date, configs: Settings, network?: string): VoteClickSummary {
  const events = wallet?.events ?? [];
  return {
    balance: String(events.length), alias: wallet?.alias, serverNow: now.toISOString(),
    history: events.slice(-20).reverse().map(([at, key], index) => ({
      id: String(events.length - index), provider: voteDirectory.find(site => site.key === key)!.name,
      at: new Date(at).toISOString(), points: 1,
    })),
    providers: voteDirectory.map(({key}) => {
      const last = events.findLast(event => event[1] === key);
      const next = last && nextVoteTime(key, new Date(last[0]));
      const pending = wallet?.pending?.[key];
      const verifiable = key === "gamestop200" ? !!network : Object.hasOwn(configs, key);
      const pendingUntil = pending && verifiable && pending.generation === configs[key]?.generation && pending.network === (key === "gamestop200" ? network : undefined) &&
        pending.created + lifetime > now.getTime() ? new Date(pending.created + lifetime).toISOString() : null;
      return { key, verifiable, pendingUntil, ...(configs[key]?.mode === "lookup" ? { lookup:true } : {}), nextVoteAt: next && next > now ? next.toISOString() : null };
    }),
  };
}

export function webLedger(store: Store, clock = () => new Date(), base = settings()) {
  function address(accountId: string) {
    const hash = digest("blackout-web-v1:" + accountId);
    return { path: votePaths[hash[0] % votePaths.length], key: hash.toString("hex") };
  }
  async function write<T>(path: string, run: (ledger: Ledger, now: Date) => { result: T; save?: boolean }) {
    for (let attempt = 0; attempt < 6; attempt++) {
      const { ledger, etag } = await store.read(path);
      const { result, save } = run(ledger, clock());
      if (!save || await store.replace(path, ledger, etag)) return result;
      await new Promise(resolve => setTimeout(resolve, 25 + Math.random() * 75));
    }
    throw new VoteError("busy", 503);
  }
  async function balance(accountId: string, network?: string) {
    const { path, key } = address(accountId);
    const primary = store.read(votePaths[0]);
    const [{ledger}, directory] = await Promise.all([path === votePaths[0] ? primary : store.read(path), primary]);
    return summary(ledger.accounts[key], clock(), configuredSites(base, directory.ledger.connections, key), network);
  }

  async function callbackConfig(provider: string) {
    if (Object.hasOwn(base, provider)) return base[provider];
    if (!voteDirectory.some(s=>s.key===provider)) throw new VoteError("provider_unavailable",409);
    const config = configuredSites(base,(await store.read(votePaths[0])).ledger.connections)[provider];
    if (!config) throw new VoteError("provider_unavailable",409);
    return config;
  }
  // Reserve a proof globally before appending to a wallet. A retry of the same
  // token can finish an interrupted write. Another wallet cannot reuse it.
  async function confirm(provider: VoteDirectoryKey, proof: VerifiedVote, generation?: string) {
    const token = trackingToken(proof.token);
    if (!/^[0-3][a-f0-9]{23}$/.test(token)) throw new VoteError("invalid_vote");
    const path = votePaths[Number(token[0])];
    const receipt = eventReceipt(provider, proof.eventId);
    function find(ledger: Ledger, now: Date) {
      const wallet = Object.values(ledger.accounts).find(w => w.pending?.[provider]?.token === token);
      const pending = wallet?.pending?.[provider];
      if (!wallet || !pending) {
        if (Object.values(ledger.accounts).some(w => w.events.some(event => event[2] === receipt))) return null;
        throw new VoteError("unknown_vote", 404);
      }
      if (pending.generation !== generation) throw new VoteError("unknown_vote",404);
      const at = proof.votedAt?.getTime() ?? now.getTime();
      if (now.getTime() >= pending.created + lifetime || !Number.isFinite(at) ||
        at < pending.created - 1000 || at > now.getTime() + 120000) throw new VoteError("expired_vote", 410);
      const latest = wallet.events.findLast(e => e[1] === provider);
      if (latest && nextVoteTime(provider, new Date(latest[0])) > now) throw new VoteError("cooldown", 409);
      return wallet;
    }
    // A provider retry after a transient storage failure can complete activation
    // without issuing another coin. An obsolete key can never enable a new setup.
    async function activate() {
      if (!generation) return;
      await write(votePaths[0], (ledger, now) => {
        const site = ledger.connections?.[provider];
        if (!site || site.generation !== generation || site.verifiedAt) return { result:false };
        site.verifiedAt = now.getTime();
        return { result:true, save:true };
      });
    }
    const before = (await store.read(path)).ledger;
    if (!find(before, clock())) {
      if (generation && Object.values(before.accounts).some(w => w.verified?.[provider] === generation)) await activate();
      return { credited: false, code: "already_recorded" };
    }
    if (proof.eventId !== token) {
      await write(votePaths[0], (ledger, now) => {
        const proofs = ledger.proofs ??= {};
        const existing = proofs[receipt];
        if (existing && existing.token !== token) throw new VoteError("duplicate_vote", 409);
        for (const [id, value] of Object.entries(proofs)) if (value.until < now.getTime()) delete proofs[id];
        proofs[receipt] = { token, until: now.getTime() + 2 * 86400000 };
        return { result: true, save: !existing };
      });
    }
    const recorded = await write<{ credited: boolean; code: string }>(path, (ledger, now) => {
      const wallet = find(ledger, now);
      if (!wallet) return { result: { credited: false, code: "already_recorded" } };
      wallet.events.push([now.getTime(), provider, receipt]);
      if (generation) (wallet.verified ??= {})[provider] = generation;
      delete wallet.pending![provider];
      return { result: { credited: true, code: "credited" }, save: true };
    });
    if (recorded.credited) await activate();
    return recorded;
  }

  return {
    balance, confirm, callbackConfig,
    async connections() {
      return overview(base, (await store.read(votePaths[0])).ledger.connections);
    },
    async configure(accountId: string, value: unknown) {
      return write(votePaths[0], ledger => {
        const connections = ledger.connections ??= {};
        editConnection(base, connections, address(accountId).key, value);
        return {result:overview(base, connections), save:true};
      });
    },
    async start(accountId: string, provider: string, ipHash?: string, received?: number) {
      const site = voteDirectory.find(s => s.key === provider);
      if (!site) throw new VoteError("provider_unavailable",409);
      const { path, key } = address(accountId);
      const configs = configuredSites(base,(await store.read(votePaths[0])).ledger.connections, key);
      const config = configs[provider];
      const network = provider === "gamestop200" ? ipHash : undefined;
      if (!(provider === "gamestop200" ? network : config)) throw new VoteError("provider_unavailable", 409);
      // Direct voting and session validation run concurrently. Use server arrival time only.
      const created = network && received !== undefined ? received : clock().getTime();
      if (network) {
        const { ledger } = await store.read(path);
        const wallet = ledger.accounts[key];
        const latest = wallet?.events.findLast(event => event[1] === site.key);
        if (latest && nextVoteTime(site.key, new Date(latest[0])) > clock()) throw new VoteError("cooldown", 409);
        const prior = wallet?.pending?.gamestop200;
        if (prior && prior.created + lifetime > created && prior.network !== network) throw new VoteError("network_pending", 409);
        await write(votePaths[0], (ledger, now) => {
          const locks = ledger.reservations ??= {};
          for (const [id, value] of Object.entries(locks)) if (value.until <= now.getTime()) delete locks[id];
          if (locks[network] && locks[network].owner !== key) throw new VoteError("network_pending", 409);
          if (locks[network] && prior && prior.created + lifetime > created)
            return { result: true };
          locks[network] = { owner: key, until: created + lifetime };
          return { result: true, save: true };
        });
      }
      return write(path, (ledger, now) => {
        const wallet = ledger.accounts[key] ??= { alias: "VC-" + randomBytes(5).toString("hex").toUpperCase(), events: [] };
        const latest = wallet.events.findLast(event => event[1] === site.key);
        if (latest && nextVoteTime(site.key, new Date(latest[0])) > now) throw new VoteError("cooldown", 409);
        const pending: NonNullable<Wallet["pending"]> = wallet.pending ??= {};
        const prior = pending[site.key];
        const reuse = prior && prior.created + lifetime > now.getTime() && prior.network === network && prior.generation === config?.generation;
        const token = reuse ? prior.token : votePaths.indexOf(path) + randomBytes(12).toString("hex").slice(1);
        pending[site.key] = reuse ? prior : { token, created, network, generation: config?.generation };
        const url = config ? voteLink(config, token) : site.url;
        return { result: { ...summary(wallet, now, configs, ipHash), url, credited: false, code: "pending" }, save: !reuse };
      });
    },
    async checkX100(accountId: string, network?: string) {
      const { path, key } = address(accountId);
      const config = base.x100top;
      if (config?.mode !== "lookup") throw new VoteError("provider_unavailable",409);
      const { ledger } = await store.read(path);
      const attempt = ledger.accounts[key]?.pending?.x100top;
      const now = clock().getTime();
      if (!attempt || attempt.created + lifetime <= now) throw new VoteError("unknown_vote",404);
      const proof = await x100Proof(config,attempt,now);
      if (proof) await confirm("x100top",proof);
      return balance(accountId,network);
    },
    async checkGamesTop(accountId: string, network?: string) {
      const { path, key } = address(accountId);
      const { ledger } = await store.read(path);
      const attempt = ledger.accounts[key]?.pending?.gamestop200;
      const now = clock().getTime();
      if (!network || !attempt || attempt.network !== network || attempt.created + lifetime <= now)
        throw new VoteError("unknown_vote", 404);
      const proof = await gamesTopProof(attempt, now);
      if (proof) await confirm("gamestop200", proof);
      return balance(accountId, network);
    },
    async ranking(month: string, resolve?: (keys: string[]) => Promise<VoterDirectory>,
      eligible?: (key: string) => boolean): Promise<MonthlyRanking> {
      const now = clock();
      const shards = await Promise.all(votePaths.map(path => store.read(path)));
      const rows: { name: string; score: number; key: string }[] = [];
      let first = utcMonth(now);
      for (const { ledger } of shards) {
        for (const [key, { alias, events }] of Object.entries(ledger.accounts)) {
          // The private accounting audit includes all receipts. The published board
          // excludes staff before calculating months, aliases, prizes or positions.
          if (eligible && !eligible(key)) continue;
          let score = 0;
          for (const [at] of events) {
            if (at > now.getTime()) continue;
            const recorded = utcMonth(new Date(at));
            if (month === "total" || recorded === month) score++;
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
        coverage: total ? "lifetime" : "account_clicks", trackingSince: null,
        lastRecordedAt: total ? now.toISOString() : null, state: "ready", fetchedAt: now.toISOString() };
    },
  };
}

// Explicit project-specific configuration. Never fall back to another ledger on an I/O failure.
export function configuredWebLedger() {
  const id = process.env.BLACKOUT_VOTES_STORE_ID;
  if (!id) return null;
  if (process.env.VERCEL_ENV !== "production" || process.env.VOTE_CLICKS_ENABLED === "true")
    throw new VoteError("not_ready", 503);
  return webLedger(privateStore(id));
}
