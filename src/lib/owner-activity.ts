import "server-only";
import {createHash} from "node:crypto";
import type {RowDataPacket} from "mysql2/promise";
import type {ReadConnection} from "./armory/database";
import {AccountSessionError} from "./account-session";
import {atUTC,dayKey,metrics,type Activity,type Metric} from "./activity";
import {pendingSetup} from "./activity-visits";

type Identity = {accountId:string; username:string};

// Pin both fields from the authenticated account service. Never accept a role,
// browser-supplied ID or a match on just the name, including after a rename.
export function isActivityOwner(identity:Identity) {
  const name = identity.username.trim();
  return /^[a-z0-9]+$/i.test(name) && createHash("sha256")
    .update(identity.accountId + ":" + name.toUpperCase()).digest("hex") ===
    "dd78590fe96b225e0740ea5fa227b7d00693787e9fe37adab17ba021b049f2ab";
}

export async function readActivity(db:ReadConnection, identity:Identity):Promise<Activity> {
  if (!isActivityOwner(identity)) throw new AccountSessionError("forbidden",403);
  try {
    return await dailyReport(db,identity);
  } catch(error) {
    if(!pendingSetup(error))throw error;
    const [rows]=await db.query<RowDataPacket[]>(
      "SELECT accounts, (SELECT COUNT(*) FROM characters_public WHERE source='new') AS active_characters FROM totals_public");
    const game=Number(rows[0]?.accounts), characters=Number(rows[0]?.active_characters);
    if(!Number.isSafeInteger(game)||!Number.isSafeInteger(characters)) throw new Error("invalid_totals");
    return {checkedAt:new Date().toISOString(),starts:{web:null,game:null,characters:null,visitors:null,views:null},
      days:{},current:{game,characters}};
  }
}

async function dailyReport(db:ReadConnection, identity:Identity):Promise<Activity> {
  const [results] = await db.execute<RowDataPacket[][]>(
    "CALL blackout_armory.read_owner_activity_v2(?,?)",[identity.accountId,identity.username.trim()]);
  const rows = results[0];
  if (!Array.isArray(rows) || !rows.length) throw new AccountSessionError("forbidden",403);
  const now = new Date();
  const data:Activity = {
    checkedAt:now.toISOString(),starts:{web:null,game:null,characters:null,visitors:null,views:null},days:{}
  };
  for (const row of rows) {
    const day = row.day_key, metric:Metric = row.metric;
    const value = Number(row.n);
    if (!metrics.includes(metric) || typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)
        || dayKey(atUTC(day)) !== day || day < "2000-01-01" || day > dayKey(now)
        || !/^\d+$/.test(String(row.n)) || !Number.isSafeInteger(value) || data.days[day]?.[metric] !== undefined)
      throw new Error("invalid_daily_counts");
    (data.days[day] ??= {})[metric] = value;
    if (!data.starts[metric] || day < data.starts[metric]) data.starts[metric] = day;
  }
  return data;
}
