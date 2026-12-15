import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { withArmoryDatabase, type ReadConnection } from "../armory/database";
import { displayForEntry } from "../armory/profile-visuals";
import { parseDonorCatalog, type DonorCatalogData } from "./catalog";
import { readDonorPreview } from "./preview";
import equipmentRules from "./equipment-rules.json";

// Blackout's Dec 8 template rules only: entry, inventory slot, class/subclass,
// allowed class/race masks and spell/trigger pairs. No saved names, gear stats,
// player records or old item values are used. Both branches of equipment_public
// resolve template values against the same current acore_world_new database.
const rules = new Map(equipmentRules.map(row => [row[0], row]));
async function equippedDonors(db: ReadConnection): Promise<DonorCatalogData> {
  const [rows] = await db.query<RowDataPacket[]>({ sql: `SELECT /*+ MAX_EXECUTION_TIME(4000) */ DISTINCT entry,template_entry,name,description,
    quality,item_level,required_level,armor,delay,dmg_min1,dmg_max1,stats_count,
    ${Array.from({ length: 10 }, (_, i) => `stat_type${i+1},stat_value${i+1}`).join(",")}
    FROM equipment_public WHERE entry IN (?)
    ORDER BY entry LIMIT 5001`, timeout: 5000 }, [[...rules.keys()]]);
  const items = rows.flatMap(row => {
    const rule = rules.get(row.entry);
    if (!rule || row.entry !== row.template_entry || !/donor/i.test(row.name)) return [];
    const [,inventory_type,item_class,item_subclass,allowable_class,allowable_race,...spells] = rule;
    const effects = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [
      [`spellid_${i+1}`, spells[2*i] ?? 0], [`spelltrigger_${i+1}`, spells[2*i+1] ?? 0],
    ]).flat());
    return [{ ...row, display_id: displayForEntry(row.entry), inventory_type, item_class, item_subclass, allowable_class, allowable_race,
      container_slots: 0, ...effects }];
  });
  return { ...parseDonorCatalog({ version: 1, items, exportedAt: new Date().toISOString() }), equippedOnly: true };
}

export async function readLiveDonorCatalog(db?: ReadConnection): Promise<DonorCatalogData> {
  if (!db) return withArmoryDatabase(connection => readLiveDonorCatalog(connection));
  const [views] = await db.query<RowDataPacket[]>({sql: `SELECT TABLE_NAME FROM information_schema.TABLES
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='donor_catalog_public'`, timeout: 5000});
  if (!views.length) return equippedDonors(db);
  const [rows] = await db.query<RowDataPacket[]>({ sql: `SELECT entry,template_entry,name,description,quality,display_id,inventory_type,
    item_class,item_subclass,allowable_class,allowable_race,item_level,required_level,armor,delay,dmg_min1,dmg_max1,container_slots,stats_count,
    ${Array.from({ length: 10 }, (_, i) => `stat_type${i+1},stat_value${i+1}`).join(",")},
    ${Array.from({ length: 5 }, (_, i) => `spellid_${i+1},spelltrigger_${i+1}`).join(",")}
    FROM donor_catalog_public ORDER BY entry LIMIT 5001`, timeout: 5000 });
  return parseDonorCatalog({ version: 1, items: rows, exportedAt: new Date().toISOString() });
}

let cached: { data: DonorCatalogData; until: number } | undefined;
let pending: Promise<DonorCatalogData> | undefined;
/** One read per minute per server process. Expired data never hides a live failure. */
export async function getDonorCatalog() {
  const preview = await readDonorPreview();
  if (preview) return preview;
  if (cached && Date.now() < cached.until) return cached.data;
  if (!pending) pending = readLiveDonorCatalog().then(data => {
    cached = { data, until: Date.now() + 60000 };
    return data;
  }).finally(() => { pending = undefined; });
  return pending;
}
