import type { ArmoryAppearance, ArmoryTransmog } from "./types";
import { visualUint } from "./appearance";

type Row = Record<string, unknown>;
const label = (value: unknown) => typeof value === "string" && value.trim() ? value.trim() : null;

/** An appearance belongs to one equipped item, never to every item sharing its slot. */
export function publicTransmogs(raw: unknown, equipment: Row[], language: "es" | "en" | "pt"): ArmoryTransmog[] | null {
  if (!Array.isArray(raw)) return null;
  const rows = raw.filter((value): value is Row => !!value && typeof value === "object" && !Array.isArray(value));
  return rows.flatMap(row => {
    const slot = visualUint(row.slot,18), entry = visualUint(row.entry), appearanceEntry = visualUint(row.appearance_entry);
    const displayId = visualUint(row.display_id), inventoryType = visualUint(row.inventory_type,28);
    if (slot === null || !entry || !appearanceEntry || !displayId || !inventoryType ||
        rows.filter(other => visualUint(other.slot,18) === slot).length !== 1 ||
        !equipment.some(item => visualUint(item.slot,18) === slot && visualUint(item.entry) === entry)) return [];
    return [{ slot, entry, appearanceEntry, displayId, inventoryType,
      name: (language === "en" ? null : label(row[`name_${language}`])) || label(row.name) }];
  }).sort((a, b) => a.slot - b.slot);
}

/** Visual overrides only: equipped item attributes and the original appearance stay intact. */
export function appearanceWithTransmogs(appearance: ArmoryAppearance, transmogs: ArmoryTransmog[],
  supported?: (displayId: number) => boolean, originalSlots?: number[]): ArmoryAppearance {
  const items = new Map(appearance.items.map(item => [item.slot, { ...item }]));
  for (const transmog of transmogs) {
    const original = items.get(transmog.slot);
    if (original && original.itemEntry !== transmog.entry) continue;
    if (supported && !supported(transmog.displayId) && original && supported(original.displayId)) {
      originalSlots?.push(transmog.slot);
      continue;
    }
    items.set(transmog.slot, { slot: transmog.slot, itemEntry: transmog.appearanceEntry,
      displayId: transmog.displayId, inventoryType: transmog.inventoryType, enchant: original?.enchant ?? 0 });
  }
  return { ...appearance, items: [...items.values()].sort((a, b) => a.slot - b.slot) };
}
