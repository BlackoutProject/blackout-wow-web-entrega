import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import type { ReadConnection } from "./armory/database";
import { AccountSessionError } from "./account-session";

type GameIdentity = {accountId: string; username: string};
type Row = Record<string, unknown>;

// Moderation text is untrusted. Do not send contact details, links, internal
// identifiers or network addresses to the browser. Display as text only.
function publicReason(value: unknown) {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g," ").trim();
  return !text || /@|https?:|www\.|discord\.gg|(?:\d{1,3}\.){3}\d|::|(?:[\da-f]{1,4}:){3}|\d{7,}|\b(?:token|secret|password|contraseña|clave|email|correo|internal|interno)\b/i.test(text)
    ? null : text.slice(0,180);
}

function integer(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const num = Number(value);
  if (!(typeof value === "number" || (typeof value === "string" && /^-?\d+$/.test(value))) ||
      !Number.isSafeInteger(num) || num < min || num > max) throw new Error("invalid_account_status");
  return num;
}

export function accountStatus(row: Row, account: GameIdentity) {
  if (String(row.account_id) !== account.accountId) throw new AccountSessionError("account_unlinked",409);
  const now = integer(row.checked_at,1,4294967295);
  const start = row.ban_start === null ? null : integer(row.ban_start,0,4294967295);
  const end = row.ban_end === null ? null : integer(row.ban_end,0,4294967295);
  if ((start === null) !== (end === null) || (start !== null && end !== null && end < start))
    throw new Error("invalid_ban");
  const mute = integer(row.mute_time,-4294967295,4294967295);
  return {
    checkedAt: now,
    // Older versions of the procedure didn't return realm permissions.
    gmLevel: row.gm_level == null ? null : integer(row.gm_level,0,255),
    vipLevel: integer(row.vip_level,0,255),
    ban: start !== null && end !== null && start <= now && (end === start || end > now)
      ? { start, until: start === end ? null : end, reason: publicReason(row.ban_reason) } : null,
    mute: mute < 0 || mute > now
      ? { until: mute > 0 ? mute : null, onLoginSeconds: mute < 0 ? -mute : null, reason: publicReason(row.mute_reason) } : null,
    playedSeconds: integer(row.played_seconds),
    highestLevel: integer(row.highest_level,0,255),
  };
}
export type MyAccountStatus = ReturnType<typeof accountStatus>;

export async function readAccountStatus(db: ReadConnection, account: GameIdentity) {
  const [results] = await db.execute<RowDataPacket[][]>(
    "CALL blackout_armory.read_my_account_status(?,?)", [account.accountId,account.username]);
  const rows = results[0];
  if (!Array.isArray(rows) || rows.length !== 1) throw new AccountSessionError("account_unlinked",409);
  return accountStatus(rows[0], account);
}
