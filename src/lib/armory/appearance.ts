import type { ArmoryAppearance } from "./types";

type Row = Record<string, unknown>;
const uint = (value: unknown, max = 4294967295) => {
  if (value === null || value === undefined || value === "" || typeof value === "boolean") return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : null;
};
/** Fail closed: never replace an unknown face/skin with a made-up default. */
export function publicAppearance(raw: unknown, equipment: Row[]): ArmoryAppearance | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Row;
  const keys = ["race", "gender", "classId", "skin", "face", "hairStyle", "hairColor", "facialStyle"] as const;
  const values = keys.map(key => uint(row[key], key === "gender" ? 1 : 255));
  if (values.some(n => n === null) || !values[0] || !values[2]) return null;
  if (![true,false,0,1].includes(row.showHelm as boolean) || ![true,false,0,1].includes(row.showCloak as boolean)) return null;
  const slots = new Set<number>();
  const items = equipment.flatMap(item => {
    const slot = uint(item.slot,18), itemEntry = uint(item.entry), displayId = uint(item.display_id), inventoryType = uint(item.inventory_type,28), enchant = uint(item.enchant_id);
    if (slot === null || slots.has(slot) || !itemEntry || !displayId || inventoryType === null || enchant === null) return [];
    slots.add(slot);
    return [{ slot, itemEntry, displayId, inventoryType, enchant }];
  });
  return { ...Object.fromEntries(keys.map((key,i) => [key,values[i]])), showHelm: !!row.showHelm, showCloak: !!row.showCloak, items } as ArmoryAppearance;
}
