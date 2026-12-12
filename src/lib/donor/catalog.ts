import { publicEquipment } from "../armory/protocol";
import type { ArmoryItem } from "../armory/types";

export const donorCategories = ["gear", "weapons", "relics", "mounts", "bags", "tokens", "other"] as const;
export type DonorCategory = typeof donorCategories[number];
export type DonorItem = ArmoryItem & { category: DonorCategory; inventoryType: number; itemClass: number; itemSubclass: number; allowableClass: number; allowableRace: number; containerSlots: number; price: number | null; effects: { id: number; trigger: number }[] };
export type DonorCatalogData = { items: DonorItem[]; exportedAt: string; equippedOnly?: boolean };
const mounts = new Set([900301, 900302, 900304, 900305, 900306, 900307, 900308, 900309, 900310, 900311, 900312]);
const tokens = new Set([60030, 60031, 70071, 70099]);
const gearSlots = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 16, 19, 20]);

export function donorClassification(entry: number, itemClass: number, inventoryType: number): { category: DonorCategory; price: number | null } {
  if (tokens.has(entry)) return { category: "tokens", price: null };
  if (mounts.has(entry)) return { category: "mounts", price: 5 };
  if (itemClass === 2) return { category: "weapons", price: 15 };
  if (itemClass === 4 && inventoryType === 28) return { category: "relics", price: 15 };
  if (itemClass === 1) return { category: "bags", price: null };
  if (itemClass === 4) return { category: "gear", price: gearSlots.has(inventoryType) ? 5 : null };
  return { category: "other", price: null };
}
export function isClassAllowed(mask: number, classId: number) {
  return Number.isInteger(classId) && classId >= 1 && classId <= 13 && (mask === -1 || (mask & (1 << (classId - 1))) !== 0);
}
export function parseDonorCatalog(value: unknown): DonorCatalogData {
  if (!value || typeof value !== "object") throw new Error("invalid_catalog");
  const raw = value as Record<string, unknown>;
  if (raw.version !== 1 || typeof raw.exportedAt !== "string" || !Number.isFinite(Date.parse(raw.exportedAt)) || !Array.isArray(raw.items) || !raw.items.length || raw.items.length > 5000) throw new Error("invalid_catalog");
  const used = new Set<number>();
  const items = raw.items.map(value => {
    if (!value || typeof value !== "object") throw new Error("invalid_item");
    const row = value as Record<string, unknown>;
    const integer = (key: string, min = 0, max = 2147483647) => {
      const n = row[key];
      if (typeof n !== "number" || !Number.isSafeInteger(n) || n < min || n > max) throw new Error(`invalid_${key}`);
      return n;
    };
    const entry = integer("entry", 1), itemClass = integer("item_class"), inventoryType = integer("inventory_type", 0, 28);
    if (used.has(entry) || row.template_entry !== entry || typeof row.name !== "string" || !row.name.trim()) throw new Error("invalid_item_identity");
    used.add(entry);
    integer("stats_count", 0, 10);
    for (let i = 1; i <= 10; i++) { integer(`stat_type${i}`); integer(`stat_value${i}`, -2147483648); }
    const effects = Array.from({ length: 5 }, (_, i) => ({ id: integer(`spellid_${i+1}`), trigger: integer(`spelltrigger_${i+1}`) })).filter(effect => effect.id > 0);
    const [item] = publicEquipment([{ ...row, slot: 0 }], "en");
    if (!item) throw new Error("invalid_item");
    return { ...item, ...donorClassification(entry, itemClass, inventoryType), inventoryType, itemClass, itemSubclass: integer("item_subclass"), allowableClass: integer("allowable_class", -1), allowableRace: integer("allowable_race", -1), containerSlots: integer("container_slots", 0, 255), effects };
  });
  return { exportedAt: raw.exportedAt, items: items.sort((a, b) => donorCategories.indexOf(a.category) - donorCategories.indexOf(b.category) || a.entry - b.entry) };
}
