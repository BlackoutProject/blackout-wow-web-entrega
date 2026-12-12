import "server-only";
import { unstable_cache } from "next/cache";
import type { RowDataPacket } from "mysql2";
import { armoryDatabase } from "./database";
import { ArmoryError, PAGE_SIZE, publicCharacter } from "./protocol";
import type { ArmoryListing, ArmorySource } from "./types";
import { readLiveProfile } from "./live-profile";
import { realmDemographics } from "./demographics";

const characterFields = "source, guid, name, race, class_id, level, guild_name";
async function select(sql: string, values: (string | number)[] = []) {
  // All queries read whitelisted public views. The dedicated DB user can only SELECT these views.
  const [rows] = await armoryDatabase().query<RowDataPacket[]>({ sql, timeout: 5000 }, values);
  return rows;
}
const getDemographics = unstable_cache(async () => {
  const rows = await select("SELECT source,race,class_id,COUNT(*) AS amount FROM characters_public GROUP BY source,race,class_id");
  return realmDemographics(rows.map(row => ({source: row.source, race: row.race, class_id: row.class_id, amount: row.amount})));
}, ["armory-demographics-v1"], {revalidate: 60});

export const listArmory = unstable_cache(async (search: string, page: number): Promise<ArmoryListing> => {
  const where = " WHERE source = 'new'" + (search ? " AND name LIKE ?" : "");
  const values = search ? [`${search}%`] : [];
  const totals = (await select("SELECT accounts FROM totals_public"))[0];
  if (!totals) throw new ArmoryError("unavailable", 503);
  const demographics = await getDemographics();
  // The headline, faction cards and unfiltered directory share one census.
  // A separately cached total can otherwise refer to a different refresh.
  const count = search ? (await select(`SELECT COUNT(*) AS matches FROM characters_public${where}`, values))[0].matches : demographics.current.total;
  const rows = await select(`SELECT ${characterFields} FROM characters_public${where} ORDER BY ${search ? "(name = ?) DESC, " : ""}name, source, guid LIMIT ? OFFSET ?`, [...values, ...(search ? [search] : []), PAGE_SIZE, (page-1)*PAGE_SIZE]);
  return { accounts: Number(totals.accounts), characters: demographics.community.total, matches: Number(count), page, pageSize: PAGE_SIZE, results: rows.map(publicCharacter), demographics, fetchedAt: new Date().toISOString() };
}, ["armory-list-new-v5"], { revalidate: 60 });

export const getArmoryProfile = unstable_cache(
  (source: ArmorySource, guid: number, language: "es" | "en" | "pt") => readLiveProfile(source, guid, language),
  ["armory-profile-new-v4"], { revalidate: 60 });
