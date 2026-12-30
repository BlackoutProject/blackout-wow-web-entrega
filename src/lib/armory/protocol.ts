import { isSupportedLanguage } from "../../i18n/settings";
import { statKeys, type ArmoryCharacter, type ArmoryItem, type CharacterStats } from "./types";

export class ArmoryError extends Error {
  constructor(public code: "invalid_request" | "not_found" | "unavailable", public status: number) { super(code); }
}
export const PAGE_SIZE = 20;
export function parseSource(value: string) {
  if (value !== "original" && value !== "new") throw new ArmoryError("invalid_request", 400);
  return value;
}
export function normalizeArmoryName(value: string) {
  return value.trim().normalize("NFC");
}
export function parseSearch(params: URLSearchParams) {
  for (const key of params.keys()) if (!["search", "page", "lang"].includes(key) || params.getAll(key).length !== 1) throw new ArmoryError("invalid_request", 400);
  const search = normalizeArmoryName(params.get("search") || "");
  // Player names only: no SQL wildcard syntax, arbitrary field names or SQL fragments.
  if (search && (search.length < 2 || search.length > 12 || !/^[\p{L}\p{M}]+$/u.test(search))) throw new ArmoryError("invalid_request", 400);
  const rawPage = params.get("page") || "1";
  if (!/^[1-9]\d{0,3}$/.test(rawPage)) throw new ArmoryError("invalid_request", 400);
  return { search, page: Number(rawPage), language: parseLanguage(params.get("lang")) };
}
// A profile can return to a filtered directory. Never accept a redirect URL.
export function directoryQuery(search: string, page: string) {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  if (page !== "1") params.set("page", page);
  const query = params.toString();
  return query ? "?" + query : "";
}
export function parseLanguage(value: string | null) {
  if (value && !isSupportedLanguage(value)) throw new ArmoryError("invalid_request", 400);
  // The realm supplies item names in Spanish, Portuguese and English only.
  if (!value || value === "es") return "es" as const;
  return value === "pt" ? "pt" as const : "en" as const;
}
export function parseGuid(value: string) {
  if (!/^[1-9]\d{0,9}$/.test(value) || Number(value) > 4294967295) throw new ArmoryError("invalid_request", 400);
  return Number(value);
}
type Row = Record<string, unknown>;
function numeric(value: unknown): number | null {
  if (value === null || value === undefined || value === "" || typeof value === "boolean") return null;
  const n = Number(value); return Number.isFinite(n) && Math.abs(n) <= Number.MAX_SAFE_INTEGER ? n : null;
}
function text(value: unknown, limit = 255) { return typeof value === "string" && value.trim() ? value.slice(0, limit) : null; }
export function publicCharacter(row: Row): ArmoryCharacter {
  const id = numeric(row.guid), name = text(row.name, 12);
  if (!id || !name) throw new ArmoryError("unavailable", 503);
  return { source: parseSource(String(row.source)), id, name, race: numeric(row.race) ?? 0, classId: numeric(row.class_id) ?? 0, level: numeric(row.level) ?? 0, guild: text(row.guild_name, 24) };
}
export function publicStats(row?: Row): CharacterStats | null {
  if (!row) return null;
  return Object.fromEntries(statKeys.map(key => [key, numeric(row[key])])) as CharacterStats;
}
export function publicEquipment(rows: Row[], language: "es" | "en" | "pt"): ArmoryItem[] {
  const used = new Set<number>();
  return rows.flatMap(row => {
    const slot = numeric(row.slot), entry = numeric(row.entry);
    if (slot === null || !Number.isInteger(slot) || slot < 0 || slot > 18 || !entry || used.has(slot)) return [];
    used.add(slot);
    const hasTemplate = numeric(row.template_entry) !== null;
    const stats: ArmoryItem["stats"] = [];
    for (let i = 1; i <= Math.min(10, Math.max(0, numeric(row.stats_count) ?? 0)); i++) {
      const type = numeric(row[`stat_type${i}`]), value = numeric(row[`stat_value${i}`]);
      if (type !== null && value !== null && value !== 0) stats.push({ type, value });
    }
    const localized = (key: string) => text(language === "en" ? undefined : row[`${key}_${language}`], 2000) || text(row[key], 2000);
    return [{ slot, entry, name: hasTemplate ? localized("name") : null, description: hasTemplate ? localized("description") : null,
      displayId: numeric(row.display_id), quality: numeric(row.quality), itemLevel: numeric(row.item_level), requiredLevel: numeric(row.required_level),
      armor: numeric(row.armor), delay: numeric(row.delay), damageMin: numeric(row.dmg_min1), damageMax: numeric(row.dmg_max1), stats }];
  }).sort((a,b) => a.slot-b.slot);
}
/** Base values printed on the items only. These are never final player stats. */
export function equipmentTotals(equipment: ArmoryItem[]) {
  const values = new Map<number, number>();
  let armor = 0;
  for (const item of equipment) {
    armor += item.armor ?? 0;
    for (const { type, value } of item.stats) values.set(type, (values.get(type) ?? 0) + value);
  }
  return { armor, stats: [...values].sort(([a],[b]) => a - b) };
}
export function armoryFailure(error: unknown) {
  const known = error instanceof ArmoryError;
  const status = known ? error.status : 503;
  return Response.json({ code: known ? error.code : "unavailable" }, { status,
    headers: { "Cache-Control": "no-store", ...(status === 503 ? { "Retry-After": "60" } : {}) } });
}
