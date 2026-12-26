import "server-only";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { openArmoryConnection, withArmoryDatabase, type ReadConnection } from "../armory/database";
import { VoteError } from "./protocol";
import type { Ledger, Store } from "./web-ledger";

type Run = <T>(work: (db: ReadConnection) => Promise<T>) => Promise<T>;

const write: Run = async work => {
  const db = await openArmoryConnection();
  try { return await work(db); }
  finally { await db.end().catch(() => db.destroy()); }
};

// SQL is the sole writer after cutover. Blob is a frozen source, never a
// second place to issue coins if an SQL operation fails or times out.
export function mysqlVoteStore(archive: Pick<Store, "read">, paths: string[],
  validate: (value: Ledger) => Ledger, read: Run = withArmoryDatabase, save: Run = write): Store {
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

  async function importArchive() {
    // Validate every partition before a single atomic INSERT. A partial set,
    // invalid response or outage must never create zero balances.
    const snapshot = await Promise.all(paths.map(async (path, index) =>
      JSON.stringify(parse(index, (await archive.read(path)).ledger))));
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
    return { ledger: parse(slot, JSON.parse(row.document_json)), etag: String(row.revision) };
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
      if (row) return row;
      migration ??= importArchive().finally(() => { migration = undefined; });
      await migration;
      row = await load(slot);
      if (!row) throw new VoteError("invalid_ledger", 503);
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
