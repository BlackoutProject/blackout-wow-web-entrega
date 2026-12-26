import "server-only";
import { BlobError } from "@vercel/blob";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { openArmoryConnection, withArmoryDatabase, type ReadConnection } from "../armory/database";
import { VoteError } from "./protocol";
import type { Ledger, Store } from "./web-ledger";
import { voteDirectory } from "./directory";
import { nextVoteTime } from "./cooldowns";

type Run = <T>(work: (db: ReadConnection) => Promise<T>) => Promise<T>;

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
      const site = voteDirectory.find(provider => provider.key === key);
      if (!site) throw new VoteError("invalid_ledger", 503);
      const last = account.events.findLast(event => event[1] === key);
      if (last && nextVoteTime(site.key, new Date(last[0])).getTime() > time) continue;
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
  now: () => number = Date.now): Store {
  let migration: Promise<void> | undefined;

  function parse(slot: number, ledger: Ledger) {
    validate(ledger);
    for (const [hash, wallet] of Object.entries(ledger.accounts)) {
      if (parseInt(hash.slice(0, 2), 16) % paths.length !== slot ||
        new Set(wallet.events.map(event => event[2])).size !== wallet.events.length)
        throw new VoteError("invalid_ledger", 503);
    }
    return ledger;
  }

  async function original(slot: number) {
    const ledger = parse(slot, (await archive.read(paths[slot])).ledger);
    if (ledger.pendingArchive) throw new VoteError("invalid_ledger", 503);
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

  async function load(slot: number) {
    const [result] = await read(db => db.execute<RowDataPacket[][]>("CALL web_vote_read_v1(?)", [slot]));
    const row = result[0][0];
    if (!row) return null;
    if (row.bucket !== slot || !/^[1-9]\d*$/.test(String(row.revision))) throw new VoteError("invalid_ledger", 503);
    const ledger = parse(slot, JSON.parse(row.document_json));
    if (ledger.pendingArchive) ledger.queueSince ??= legacyFreezeBound;
    return { ledger, etag: String(row.revision) };
  }

  return {
    async read(path) {
      const slot = paths.indexOf(path);
      if (slot < 0) throw new VoteError("invalid_ledger", 503);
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
        let history: Ledger;
        try { history = await original(slot); }
        catch (error) {
          // A validated SQL queue is usable even if an archive read timed out
          // or the provider returned no file. Never merge invalid history.
          if (!archiveOffline(error) && !(error instanceof VoteError && error.code === "not_ready") &&
            !(error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name))) throw error;
          retryAfter = now() + retryInterval;
          return row;
        }
        // Never overwrite a simultaneous receipt. A competing writer either
        // completed recovery, or left another queued event for the next read.
        await this.replace(path, reconcile(history, row.ledger), row.etag);
        row = await load(slot);
        if (!row) throw new VoteError("invalid_ledger", 503);
      }
      return row;
    },
    async replace(path, ledger, etag) {
      const slot = paths.indexOf(path);
      if (slot < 0 || !/^[1-9]\d*$/.test(etag)) throw new VoteError("not_ready", 503);
      const [result] = await save(db => db.execute<ResultSetHeader>(
        "CALL web_vote_save_v1(?,?,?)", [slot, etag, JSON.stringify(parse(slot, ledger))]));
      return result.affectedRows === 1;
    },
  };
}
