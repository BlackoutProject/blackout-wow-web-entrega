import "server-only";
import { isDeepStrictEqual } from "node:util";
import { BlobError } from "@vercel/blob";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { openArmoryConnection, withArmoryDatabase, type ReadConnection } from "../armory/database";
import { VoteError } from "./protocol";
import type { Ledger, Store } from "./web-ledger";
import { voteReceiptDirectory } from "./directory";
import { nextVoteTime } from "./cooldowns";
import { isPrize } from "./prize-receipts";

type Run = <T>(work: (db: ReadConnection) => Promise<T>) => Promise<T>;
export type DeferRecovery = (work: () => Promise<void>) => void;

const write: Run = async work => {
  const db = await openArmoryConnection();
  try { return await work(db); }
  finally { await db.end().catch(() => db.destroy()); }
};

// Avoid probing a suspended archive on every vote. Never cache account data.
let retryAfter = 0;
const retryInterval = 10 * 60_000;
// Blackout's four original queues were imported atomically before the first
// SQL-only receipt. This upper bound applies only to the pre-timestamp migration.
const legacyFreezeBound = Date.parse("2026-12-26T08:11:35.563Z");

// The SDK ships both ESM and CommonJS builds. A BlobError from the other
// module instance isn't instanceof this constructor, but has the same prefix.
function archiveOffline(error: unknown) {
  return error instanceof BlobError || (error instanceof Error && error.message.startsWith("Vercel Blob:"));
}

function reconcile(original: Ledger, pending: Ledger) {
  // Only SQL can issue this adjustment. Preserve it across any subsequent
  // recovery and keep votes already accepted under the new SQL timers.
  if (pending.award) original.award = structuredClone(pending.award);
  // Blob was frozen before the SQL queue was opened. Until all four partitions
  // recover, old records from faster partitions must not inflate their scores.
  original.archiveThrough = 0;
  for (const account of Object.values(original.accounts)) {
    for (const [at] of account.events) original.archiveThrough = Math.max(original.archiveThrough, at);
  }
  for (const [hash, wallet] of Object.entries(pending.accounts)) {
    const account = original.accounts[hash] ??= { alias: wallet.alias, events: [] };
    const receipts = new Set(account.events.map(event => event[2]));
    for (const [time, key, id] of wallet.events) {
      if (receipts.has(id)) continue;
      if (isPrize(key)) {
        account.events.push([time, key, id]);
        receipts.add(id);
        continue;
      }
      const site = voteReceiptDirectory.find(provider => provider.key === key);
      if (!site) throw new VoteError("invalid_ledger", 503);
      const last = account.events.findLast(event => event[1] === key);
      if ((!pending.award || time <= pending.award.issuedAt) &&
          last && nextVoteTime(site.key, new Date(last[0])).getTime() > time) continue;
      account.events.push([time, key, id]);
      receipts.add(id);
    }
    account.events.sort((a,b) => a[0]-b[0]);
  }
  return original;
}

// SQL is the sole writer after cutover. Blob is a frozen source, never a
// second place to issue coins if an SQL operation fails or times out.
export function mysqlVoteStore(archive: Pick<Store, "read">, paths: string[],
  validate: (value: Ledger) => Ledger, read: Run = withArmoryDatabase, save: Run = write,
  now: () => number = Date.now, live?: { deferRecovery?: DeferRecovery }): Store {
  let migration: Promise<void> | undefined;
  let recovery: Promise<void> | undefined;

  function parse(slot: number, ledger: Ledger) {
    validate(ledger);
    if (ledger.award && Object.keys(ledger.award.amounts).some(hash =>
      parseInt(hash.slice(0, 2), 16) % paths.length !== slot)) throw new VoteError("invalid_ledger", 503);
    for (const [hash, wallet] of Object.entries(ledger.accounts)) {
      if (parseInt(hash.slice(0, 2), 16) % paths.length !== slot ||
        new Set(wallet.events.map(event => event[2])).size !== wallet.events.length)
        throw new VoteError("invalid_ledger", 503);
    }
    return ledger;
  }

  async function original(slot: number) {
    const ledger = parse(slot, (await archive.read(paths[slot])).ledger);
    if (ledger.pendingArchive || ledger.award) throw new VoteError("invalid_ledger", 503);
    return ledger;
  }

  async function importArchive() {
    let snapshot: string[];
    try {
      snapshot = await Promise.all(paths.map(async (_, index) => JSON.stringify(await original(index))));
    } catch (error) {
      // Only a provider outage permits queueing. Never turn a missing file,
      // invalid response or corrupt wallet into a zero balance.
      if (!archiveOffline(error)) throw error;
      retryAfter = now() + retryInterval;
      const queueSince = now();
      snapshot = paths.map(() => JSON.stringify({version:1, pendingArchive:true, queueSince, accounts:{}}));
    }
    try {
      await save(db => db.execute("CALL web_vote_import_v1(?,?,?,?)", snapshot));
    } catch (error) {
      // Another instance may have finished first. Read its committed row below.
      if ((error as {code?:string}).code !== "ER_DUP_ENTRY") throw error;
    }
  }

  async function load(slot: number, run: Run = read) {
    const [result] = await run(db => db.execute<RowDataPacket[][]>("CALL web_vote_read_v1(?)", [slot]));
    const row = result[0][0];
    if (!row) return null;
    if (row.bucket !== slot || !/^[1-9]\d*$/.test(String(row.revision))) throw new VoteError("invalid_ledger", 503);
    const ledger = parse(slot, JSON.parse(row.document_json));
    if (ledger.pendingArchive) ledger.queueSince ??= legacyFreezeBound;
    return { ledger, etag: String(row.revision) };
  }

  async function saveVersion(db: ReadConnection, slot: number, ledger: Ledger, etag: string) {
    const [result] = await db.execute<ResultSetHeader>(
      "CALL web_vote_save_v1(?,?,?)", [slot, etag, JSON.stringify(parse(slot, ledger))]);
    return result.affectedRows === 1;
  }

  // One successful archive probe restores EVERY account, including players who
  // have not logged back in. Never take SQL locks while contacting Blob.
  async function recoverAccounts(probe: number) {
    const first = await original(probe);
    const rows = await Promise.all(paths.map((_, slot) => load(slot)));
    const changes = await Promise.all(rows.map(async (row, slot) => {
      if (!row) throw new VoteError("invalid_ledger", 503);
      if (!row.ledger.pendingArchive) return null;
      const history = slot === probe ? first : await original(slot);
      const merged = parse(slot, reconcile(structuredClone(history), row.ledger));
      // The migration is append-only. Every previous wallet must still have
      // the same alias and all original receipts after the merge.
      for (const [key, wallet] of Object.entries(history.accounts)) {
        const account = merged.accounts[key];
        const receipts = new Map(account.events.map(event => [event[2], event]));
        if (account.alias !== wallet.alias || wallet.events.some(([time, site, id]) => {
          const event = receipts.get(id);
          return !event || event[0] !== time || event[1] !== site;
        })) throw new VoteError("invalid_ledger", 503);
      }
      return {slot, ledger: merged, etag: row.etag};
    }));
    if (!changes.some(Boolean)) return;
    await save(async db => {
      await db.query("START TRANSACTION");
      try {
        for (const change of changes) {
          if (!change) continue;
          const {slot, ledger, etag} = change;
          if (!await saveVersion(db, slot, ledger, etag)) {
            // A concurrent vote or another recovery won. Discard this entire
            // attempt and read fresh versions on the next request.
            await db.query("ROLLBACK");
            return;
          }
          const saved = await load(slot, work => work(db));
          if (!saved || !isDeepStrictEqual(saved.ledger, ledger)) throw new VoteError("invalid_ledger", 503);
        }
        await db.query("COMMIT");
      } catch (error) {
        await db.query("ROLLBACK").catch(() => undefined);
        throw error;
      }
    });
  }

  return {
    async read(path) {
      const slot = paths.indexOf(path);
      if (slot < 0) throw new VoteError("invalid_ledger", 503);
      // Production has already migrated. Never bootstrap an empty wallet or
      // serve a stale archive if a committed SQL partition becomes unavailable.
      if (live) {
        const row = await load(slot);
        if (!row) throw new VoteError("not_ready", 503);
        if (row.ledger.pendingArchive && live.deferRecovery && now() >= retryAfter) {
          // Only an authenticated wallet request schedules a probe. Neither the
          // public leaderboard nor a user's credit waits for the old provider.
          retryAfter = now() + retryInterval;
          try {
            live.deferRecovery(async () => {
              try { await recoverAccounts(slot); }
              catch (error) {
                if (!archiveOffline(error)) console.warn("Vote archive recovery deferred");
              }
            });
          } catch {
            // A response without a background task facility still has a valid SQL row.
            console.warn("Vote archive recovery could not be scheduled");
          }
        }
        return row;
      }
      let row;
      try { row = await load(slot); }
      catch (error) {
        // While ops/voting/09 is awaiting installation the existing balances
        // remain readable. Never treat a network or parsing error as absence.
        if (!["ER_SP_DOES_NOT_EXIST","ER_PROCACCESS_DENIED_ERROR"].includes((error as {code:string}).code)) throw error;
        return { ledger: parse(slot, (await archive.read(path)).ledger), etag: "archive" };
      }
      if (!row) {
        migration ??= importArchive().finally(() => { migration = undefined; });
        await migration;
        row = await load(slot);
        if (!row) throw new VoteError("invalid_ledger", 503);
      }
      if (row.ledger.pendingArchive && now() >= retryAfter) {
        try {
          recovery ??= recoverAccounts(slot).finally(() => { recovery = undefined; });
          await recovery;
        }
        catch (error) {
          // A validated SQL queue is usable even if an archive read timed out
          // or the provider returned no file. Never merge invalid history.
          if (!archiveOffline(error) && !(error instanceof VoteError && error.code === "not_ready") &&
            !(error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name))) throw error;
          retryAfter = now() + retryInterval;
          return row;
        }
        row = await load(slot);
        if (!row) throw new VoteError("invalid_ledger", 503);
      }
      return row;
    },
    async replace(path, ledger, etag) {
      const slot = paths.indexOf(path);
      if (slot < 0 || !/^[1-9]\d*$/.test(etag)) throw new VoteError("not_ready", 503);
      return save(db => saveVersion(db, slot, ledger, etag));
    },
  };
}
