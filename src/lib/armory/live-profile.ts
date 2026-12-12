import "server-only";
import type { Pool, RowDataPacket } from "mysql2/promise";
import { armoryDatabase } from "./database";
import { publicAppearance } from "./appearance";
import { publicTransmogs } from "./transmog";
import { publicCharacter, publicEquipment, publicStats } from "./protocol";
import { statKeys, type ArmoryProfile, type ArmorySource } from "./types";

/** Read public views only. Transmogs never replace equipped-item attributes. */
export async function readLiveProfile(source: ArmorySource, guid: number, language: "es" | "en" | "pt", database?: Pool): Promise<ArmoryProfile | null> {
  if (source !== "new") return null;
  const db = database ?? armoryDatabase();
  const select = async (sql: string) => {
    const [rows] = await db.query<RowDataPacket[]>({ sql, timeout: 5000 }, [source, guid]);
    return rows;
  };
  const character = await select("SELECT source,guid,name,race,class_id,level,guild_name FROM characters_public WHERE source=? AND guid=? LIMIT 1");
  if (!character[0]) return null;
  const [equipment, stats, appearance, transmogs] = await Promise.all([
    select(`SELECT e.slot,e.entry,e.template_entry,e.name,e.name_es,e.name_pt,e.description,e.description_es,e.description_pt,
      e.quality,e.item_level,e.required_level,e.armor,e.delay,e.dmg_min1,e.dmg_max1,e.stats_count,
      ${Array.from({ length: 10 }, (_, i) => `e.stat_type${i+1},e.stat_value${i+1}`).join(",")},
      v.display_id,v.inventory_type,v.enchant_id
      FROM equipment_public e LEFT JOIN equipment_visuals_public v
        ON v.source=e.source AND v.guid=e.guid AND v.slot=e.slot AND v.entry=e.entry
      WHERE e.source=? AND e.guid=? ORDER BY e.slot`),
    select(`SELECT ${statKeys.join(",")} FROM stats_public WHERE source=? AND guid=? LIMIT 1`),
    select("SELECT race,gender,classId,skin,face,hairStyle,hairColor,facialStyle,showHelm,showCloak FROM appearance_public WHERE source=? AND guid=? LIMIT 1"),
    select("SELECT slot,entry,appearance_entry,display_id,inventory_type,name,name_es,name_pt FROM transmogs_public WHERE source=? AND guid=? ORDER BY slot"),
  ]);
  return { character: publicCharacter(character[0]), equipment: publicEquipment(equipment, language), stats: publicStats(stats[0]),
    appearance: publicAppearance(appearance[0], equipment), transmogs: publicTransmogs(transmogs, equipment, language), fetchedAt: new Date().toISOString() };
}
