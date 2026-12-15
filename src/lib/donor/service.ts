import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { withArmoryDatabase, type ReadConnection } from "../armory/database";
import { publicEquipment } from "../armory/protocol";
import { parseDonorCatalog, type DonorCatalogData, type DonorItem } from "./catalog";
import { readDonorPreview } from "./preview";
import { itemSlots } from "./showroom";
import catalog from "../../data/donor-catalog.json";

// equipment_public only includes items worn by at least one player. Keep all
// equipable templates from the realm export, even when nobody wears a variant.
const templates = new Map((catalog.items as DonorItem[])
  .filter(item => itemSlots(item).length > 0)
  .map(item => [item.entry, item]));
async function donorEquipment(db: ReadConnection): Promise<DonorCatalogData> {
  const [rows] = await db.query<RowDataPacket[]>({ sql: `SELECT /*+ MAX_EXECUTION_TIME(4000) */ DISTINCT entry,template_entry,name,description,
    quality,item_level,required_level,armor,delay,dmg_min1,dmg_max1,stats_count,
    ${Array.from({ length: 10 }, (_, i) => `stat_type${i+1},stat_value${i+1}`).join(",")}
    FROM equipment_public WHERE entry IN (?)
    ORDER BY entry LIMIT 5001`, timeout: 5000 }, [[...templates.keys()]]);
  const items = new Map(templates);
  for (const row of rows) {
    const template = templates.get(row.entry);
    if (!template || row.entry !== row.template_entry || !/donor/i.test(row.name)) continue;
    const [item] = publicEquipment([{ ...row, slot: 0, display_id: template.displayId }], "en");
    if (item) items.set(item.entry, { ...template, ...item });
  }
  return { exportedAt: catalog.exportedAt, items: [...items.values()] };
}

export async function readLiveDonorCatalog(db?: ReadConnection): Promise<DonorCatalogData> {
  if (!db) return withArmoryDatabase(connection => readLiveDonorCatalog(connection));
  const [views] = await db.query<RowDataPacket[]>({sql: `SELECT TABLE_NAME FROM information_schema.TABLES
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='donor_catalog_public'`, timeout: 5000});
  if (!views.length) return donorEquipment(db);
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
