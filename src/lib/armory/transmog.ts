import type { ArmoryAppearance, ArmoryTransmog } from "./types";

type Row = Record<string, unknown>;
const uint = (value: unknown, max = 4294967295) => typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
const label = (value: unknown) => typeof value === "string" && value.trim() ? value.trim() : null;

/** An appearance belongs to one equipped item, never to every item sharing its slot. */
export function publicTransmogs(raw: unknown, equipment: Row[], language: "es" | "en" | "pt"): ArmoryTransmog[] | null {
  if (!Array.isArray(raw)) return null;
  const rows = raw.filter((value): value is Row => !!value && typeof value === "object" && !Array.isArray(value));
  return rows.flatMap(row => {
    if (!uint(row.slot, 18) || !uint(row.entry) || !row.entry || !uint(row.appearance_entry) || !row.appearance_entry ||
        !uint(row.display_id) || !row.display_id || !uint(row.inventory_type, 28) || !row.inventory_type ||
        rows.filter(other => other.slot === row.slot).length !== 1 ||
        !equipment.some(item => Number(item.slot) === row.slot && Number(item.entry) === row.entry)) return [];
    return [{ slot: row.slot as number, entry: row.entry as number, appearanceEntry: row.appearance_entry as number,
      displayId: row.display_id as number, inventoryType: row.inventory_type as number,
      name: (language === "en" ? null : label(row[`name_${language}`])) || label(row.name) }];
  }).sort((a, b) => a.slot - b.slot);
}

/** Visual overrides only: equipped item attributes and the original appearance stay intact. */
export function appearanceWithTransmogs(appearance: ArmoryAppearance, transmogs: ArmoryTransmog[]): ArmoryAppearance {
  const items = new Map(appearance.items.map(item => [item.slot, { ...item }]));
  for (const transmog of transmogs) {
    const original = items.get(transmog.slot);
    if (original && original.itemEntry !== transmog.entry) continue;
    items.set(transmog.slot, { slot: transmog.slot, itemEntry: transmog.appearanceEntry,
      displayId: transmog.displayId, inventoryType: transmog.inventoryType, enchant: original?.enchant ?? 0 });
  }
  return { ...appearance, items: [...items.values()].sort((a, b) => a.slot - b.slot) };
}
