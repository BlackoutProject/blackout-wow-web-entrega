import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { withArmoryDatabase, type ReadConnection } from "../armory/database";
import { parseDonorCatalog, type DonorCatalogData } from "./catalog";
import { readDonorPreview } from "./preview";

export async function readLiveDonorCatalog(db?: ReadConnection): Promise<DonorCatalogData> {
  if (!db) return withArmoryDatabase(connection => readLiveDonorCatalog(connection));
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
