import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { openArmoryConnection } from "../armory/database";
import { isActivityOwner } from "../owner-activity";
import type { TokenMailbox, VoteClickSummary } from "./directory";
import { digest, VoteError } from "./protocol";

type Identity = { accountId: string; username: string };
// Private mailbox pilot only. Never grant the owner's analytics or other
// account privileges. SQL also checks the login and current realm ownership.
const invited = new Set([
  "f820635977b85671df044d098651b56de7d51bbb2bd2f3fdf9bdcc25cdfdf400",
  "b9dfd1fa8e94ae68148fe9e24449517a204f92c3340844f9c69cda98d99a5fdb",
]);
export function canUseTokenMailbox(identity: Identity) {
  return isActivityOwner(identity) || (identity.username.trim().length > 0 &&
    invited.has(digest("blackout-web-v1:" + identity.accountId).toString("hex")));
}

export type Delivery = { requestId: string; guid: number; amount: number; before: number };

export function parseDelivery(value: unknown): Delivery {
  if (!value || typeof value !== "object" || Object.keys(value).sort().join() !== "amount,before,guid,requestId")
    throw new VoteError("invalid_request");
  const {requestId,guid,amount,before} = value as Delivery;
  if (typeof requestId !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(requestId)
    || !Number.isSafeInteger(guid) || guid <= 0 || guid > 4294967295 ||
    !Number.isSafeInteger(amount) || amount < 1 || amount > 50000 ||
    !Number.isSafeInteger(before) || before < 0) throw new VoteError("invalid_request");
  return {requestId,guid,amount,before};
}

export async function ownerMailbox(identity: Identity, order?: Delivery): Promise<TokenMailbox> {
  if (!canUseTokenMailbox(identity)) throw new VoteError("forbidden",403);
  const owner = isActivityOwner(identity);
  const db = await openArmoryConnection();
  try {
    const args = [identity.accountId, identity.username.trim(), order?.requestId ?? null,
      order?.guid ?? null, order?.amount ?? null, order?.before ?? null];
    // Roll out without interrupting the existing mailbox. Only try the previous
    // routine if MySQL rejected this CALL before it could run, never on a timeout.
    const routines = owner
      ? ["token_mail_relog_v1", "owner_token_mail_v2", "owner_token_mail_v1"]
      : ["token_mail_relog_v1", "pilot_token_mail_v1"];
    let sets: RowDataPacket[][] | undefined;
    for (const routine of routines) {
      try {
        [sets] = await db.execute<RowDataPacket[][]>(`CALL blackout_armory.${routine}(?,?,?,?,?,?)`, args);
        break;
      } catch (error) {
        const {code,sqlMessage} = error as {code?:string;sqlMessage?:string};
        if (routine === routines.at(-1) ||
          (code !== "ER_PROCACCESS_DENIED_ERROR" && code !== "ER_SP_DOES_NOT_EXIST") ||
          !sqlMessage?.includes(routine)) throw error;
      }
    }
    if (!sets) throw new VoteError("mail_unavailable",503);
    const row = sets[0]?.[0], sent = Number(row?.sent);
    if (!Number.isSafeInteger(sent) || sent < 0 || !Array.isArray(sets[1]) || !Array.isArray(sets[2])
      || (order ? !["sent","already_sent"].includes(row?.result) || sent < order.before + order.amount
        : row?.result !== "ready")) throw new VoteError("mail_unavailable",503);
    return {
      sent,
      characters: sets[1].map(c=>({guid:Number(c.guid),name:c.name,level:Number(c.level),online:Number(c.online)!==0})),
      recent: sets[2].map(r=>({name:r.recipient,amount:Number(r.amount),at:r.sent_at})),
    };
  } catch (error) {
    const {sqlState,sqlMessage} = error as {sqlState?:string;sqlMessage?:string};
    if (sqlState==="45000" && sqlMessage && /^mail_(online|character|conflict|stale|full|insufficient|invalid|unavailable|forbidden)$/.test(sqlMessage))
      throw new VoteError(sqlMessage,sqlMessage==="mail_forbidden"?403:409);
    throw error;
  } finally { await db.end().catch(()=>db.destroy()); }
}

// Gross credits remain immutable for history, cooldowns and standings. Debits have
// their own durable receipts. Never display gross credits as spendable on a read error.
export async function personalBalance<T extends VoteClickSummary>(identity: Identity, summary: T, receipt?: TokenMailbox): Promise<T> {
  if (!canUseTokenMailbox(identity) || summary.balance === null) return summary;
  let mailbox: TokenMailbox;
  try {
    mailbox = receipt ?? await ownerMailbox(identity);
  } catch (error) {
    // Permission to run the pilot is separate from permission to vote.
    // No mailbox or spend action. The UI labels this figure as lifetime receipts.
    const code = (error as {code?:string})?.code;
    if (code === "ER_PROCACCESS_DENIED_ERROR" || code === "ER_SP_DOES_NOT_EXIST" ||
      (error instanceof VoteError && error.message === "mail_forbidden"))
      return {...summary, receivedOnly:true};
    throw error;
  }
  return applyMailReceipts(summary,mailbox);
}

// Project a spendable balance without mutating the credit history used by both boards.
export function applyMailReceipts<T extends VoteClickSummary>(summary: T, mailbox: TokenMailbox): T {
  if (summary.balance === null || summary.mailbox || summary.receivedOnly ||
    !Number.isSafeInteger(mailbox.sent) || mailbox.sent < 0) throw new VoteError("mail_unavailable",503);
  const net = BigInt(summary.balance) - BigInt(mailbox.sent);
  if (net < BigInt(0)) throw new VoteError("mail_unavailable",503);
  return {...summary,balance:net.toString(),mailbox};
}
