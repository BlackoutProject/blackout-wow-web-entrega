import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { withArmoryDatabase, type ReadConnection } from "./database";
import { publicAppearance } from "./appearance";
import { publicTransmogs } from "./transmog";
import { publicCharacter, publicEquipment, publicStats } from "./protocol";
import { statKeys, type ArmoryProfile, type ArmorySource } from "./types";

/** Read public views only. Transmogs never replace equipped-item attributes. */
export async function readLiveProfile(source: ArmorySource, guid: number, language: "es" | "en" | "pt", database?: ReadConnection): Promise<ArmoryProfile | null> {
  if (source !== "new") return null;
  if (!database) return withArmoryDatabase(db => readLiveProfile(source, guid, language, db));
  const db = database;
  const select = async (sql: string) => {
    const [rows] = await db.query<RowDataPacket[]>({ sql, timeout: 5000 }, [source, guid]);
    return rows;
  };
  const character = await select("SELECT source,guid,name,race,class_id,level,guild_name FROM characters_public WHERE source=? AND guid=? LIMIT 1");
  if (!character[0]) return null;
  // MySQL exposes only tables readable by this installation's web user.
  // Optional feeds may be installed independently of the equipment directory.
  const [feeds] = await db.query<RowDataPacket[]>({
    sql: `SELECT TABLE_NAME AS feed FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN
      ('equipment_visuals_public','appearance_public','transmogs_public','stats_public')`,
    timeout: 5000,
  });
  const available = new Set(feeds.map(row => row.feed));
  const visuals = available.has("equipment_visuals_public");
  const [equipment, stats, appearance, transmogs] = await Promise.all([
    select(`SELECT e.slot,e.entry,e.template_entry,e.name,e.name_es,e.name_pt,e.description,e.description_es,e.description_pt,
      e.quality,e.item_level,e.required_level,e.armor,e.delay,e.dmg_min1,e.dmg_max1,e.stats_count,
      ${Array.from({ length: 10 }, (_, i) => `e.stat_type${i+1},e.stat_value${i+1}`).join(",")}
      ${visuals ? ",v.display_id,v.inventory_type,v.enchant_id" : ""}
      FROM equipment_public e
      ${visuals ? `LEFT JOIN equipment_visuals_public v
        ON v.source=e.source AND v.guid=e.guid AND v.slot=e.slot AND v.entry=e.entry` : ""}
      WHERE e.source=? AND e.guid=? ORDER BY e.slot`),
    available.has("stats_public") ? select(`SELECT ${statKeys.join(",")} FROM stats_public WHERE source=? AND guid=? LIMIT 1`) : [],
    visuals && available.has("appearance_public")
      ? select("SELECT race,gender,classId,skin,face,hairStyle,hairColor,facialStyle,showHelm,showCloak FROM appearance_public WHERE source=? AND guid=? LIMIT 1") : [],
    available.has("transmogs_public")
      ? select("SELECT slot,entry,appearance_entry,display_id,inventory_type,name,name_es,name_pt FROM transmogs_public WHERE source=? AND guid=? ORDER BY slot") : null,
  ]);
  return { character: publicCharacter(character[0]), equipment: publicEquipment(equipment, language), stats: publicStats(stats[0]),
    appearance: publicAppearance(appearance[0], equipment), transmogs: publicTransmogs(transmogs, equipment, language), fetchedAt: new Date().toISOString() };
}
