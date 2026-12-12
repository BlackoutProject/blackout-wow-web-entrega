import "server-only";
import { freshRead } from "../fresh-read";
import type { RowDataPacket } from "mysql2";
import { withArmoryDatabase } from "./database";
import { ArmoryError, PAGE_SIZE, publicCharacter } from "./protocol";
import type { ArmoryListing, ArmorySource } from "./types";
import { readLiveProfile } from "./live-profile";
import { realmDemographics } from "./demographics";

const characterFields = "source, guid, name, race, class_id, level, guild_name";
async function select(sql: string, values: (string | number)[] = []) {
  // All queries read whitelisted public views. The dedicated DB user can only SELECT these views.
  const [rows] = await withArmoryDatabase(db => db.query<RowDataPacket[]>({ sql, timeout: 5000 }, values));
  return rows;
}
const getCensus = freshRead(async () => {
  const [[totals], rows] = await Promise.all([
    select("SELECT accounts FROM totals_public"),
    select("SELECT source,race,class_id,COUNT(*) AS amount FROM characters_public GROUP BY source,race,class_id"),
  ]);
  if (!totals) throw new ArmoryError("unavailable", 503);
  const demographics = realmDemographics(rows.map(row => ({source: row.source, race: row.race, class_id: row.class_id, amount: row.amount})));
  return { accounts: Number(totals.accounts), demographics };
}, 15_000, 1);

export const listArmory = freshRead(async (search: string, page: number): Promise<ArmoryListing> => {
  // The realm view exposes a binary collation. Fold explicitly for matches,
  // but keep the exact accent spelling first when several names fold alike.
  const name = "CONVERT(name USING utf8mb4) COLLATE utf8mb4_0900_ai_ci";
  const where = " WHERE source = 'new'" + (search ? ` AND ${name} LIKE ?` : "");
  const values = search ? [`%${search}%`] : [];
  const priority = search ? `(CAST(LOWER(name) AS BINARY) = CAST(LOWER(?) AS BINARY)) DESC,
      (${name} = ?) DESC, (${name} LIKE ?) DESC, ` : "";
  const [{ accounts, demographics }, rows, counts] = await Promise.all([
    getCensus(),
    select(`SELECT ${characterFields} FROM characters_public${where} ORDER BY ${priority}name, source, guid LIMIT ? OFFSET ?`, [...values, ...(search ? [search, search, search + "%"] : []), PAGE_SIZE, (page-1)*PAGE_SIZE]),
    search ? select(`SELECT COUNT(*) AS matches FROM characters_public${where}`, values) : null,
  ]);
  const matches = counts ? Number(counts[0].matches) : demographics.current.total;
  return { accounts, characters: demographics.community.total, matches, page, pageSize: PAGE_SIZE, results: rows.map(publicCharacter), demographics, fetchedAt: new Date().toISOString() };
}, 2_000);

export const getArmoryProfile = freshRead(
  (source: ArmorySource, guid: number, language: "es" | "en" | "pt") => readLiveProfile(source, guid, language),
  2_000);
