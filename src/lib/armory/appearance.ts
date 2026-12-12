import type { ArmoryAppearance } from "./types";

type Row = Record<string, unknown>;
export const visualUint = (value: unknown, max = 4294967295) => {
  if (typeof value !== "number" && !(typeof value === "string" && /^\d{1,10}$/.test(value))) return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : null;
};
/** Fail closed: never replace an unknown face/skin with a made-up default. */
export function publicAppearance(raw: unknown, equipment: Row[]): ArmoryAppearance | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Row;
  const keys = ["race", "gender", "classId", "skin", "face", "hairStyle", "hairColor", "facialStyle"] as const;
  const values = keys.map(key => visualUint(row[key], key === "gender" ? 1 : 255));
  if (values.some(n => n === null) || !values[0] || !values[2]) return null;
  const flag = (value: unknown) => typeof value === "boolean" ? Number(value) : visualUint(value,1);
  const showHelm = flag(row.showHelm), showCloak = flag(row.showCloak);
  if (showHelm === null || showCloak === null) return null;
  const slots = new Set<number>();
  const items = equipment.flatMap(item => {
    const slot = visualUint(item.slot,18), itemEntry = visualUint(item.entry), displayId = visualUint(item.display_id), inventoryType = visualUint(item.inventory_type,28), enchant = visualUint(item.enchant_id);
    if (slot === null || slots.has(slot) || !itemEntry || !displayId || inventoryType === null || enchant === null) return [];
    slots.add(slot);
    return [{ slot, itemEntry, displayId, inventoryType, enchant }];
  });
  return { ...Object.fromEntries(keys.map((key,i) => [key,values[i]])), showHelm: !!showHelm, showCloak: !!showCloak, items } as ArmoryAppearance;
}
