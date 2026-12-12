import "server-only";
import path from "node:path";
import { readSnapshotFile } from "./snapshot-file";
import { ArmoryError, PAGE_SIZE, publicCharacter, publicEquipment, publicStats } from "./protocol";
import { publicAppearance } from "./appearance";
import { publicTransmogs } from "./transmog";
import { realmDemographics } from "./demographics";
import type { ArmoryListing, ArmoryProfile, ArmorySource } from "./types";

type Row = Record<string, unknown>;
/** Explicit local preview only. Never substitutes stale exports for a live outage. */
export async function readArmorySnapshot() {
  if (process.env.NODE_ENV !== "development" || process.env.ARMORY_LOCAL_SNAPSHOT !== "true") return null;
  const raw = await readSnapshotFile(path.join(process.cwd(), ".qa", "armory-export.json")) as { version?: number; profiles?: Row[]; exportedAt: string; totals?: {accounts: number; characters: number} };
  if (!raw || typeof raw !== "object" || !raw.totals) throw new ArmoryError("unavailable",503);
  if (raw.version !== 1 || !Array.isArray(raw.profiles) || raw.profiles.length > 20000 || !Number.isFinite(Date.parse(raw.exportedAt))) throw new ArmoryError("unavailable",503);
  for (const key of ["accounts","characters"] as const) if (!Number.isSafeInteger(raw.totals[key]) || raw.totals[key] < 0) throw new ArmoryError("unavailable",503);
  return { exportedAt: String(raw.exportedAt), totals: { accounts: raw.totals.accounts as number, characters: raw.totals.characters as number }, rows: raw.profiles as Row[] };
}
export async function listSnapshot(search: string, page: number): Promise<ArmoryListing | null> {
  const snapshot = await readArmorySnapshot();
  if (!snapshot) return null;
  const fold = (name: string) => name.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ø", "o");
  const query = fold(search);
  const rank = (name: string) => name.toLowerCase() === search.toLowerCase() ? 3 :
    fold(name) === query ? 2 : fold(name).startsWith(query) ? 1 : 0;
  const current = snapshot.rows.filter(row => row.source === "new");
  const results = current.map(publicCharacter).filter(c => fold(c.name).includes(query))
    .sort((a,b) => rank(b.name)-rank(a.name) || a.name.localeCompare(b.name) || a.id-b.id);
  const demographics = realmDemographics(snapshot.rows.map(row => ({source: row.source, race: row.race, class_id: row.class_id, amount: 1})));
  return { ...snapshot.totals, demographics, results: results.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE), matches: results.length, page, pageSize: PAGE_SIZE, fetchedAt: snapshot.exportedAt, snapshot: { exportedAt: snapshot.exportedAt, availableCharacters: current.length } };
}
export async function profileSnapshot(source: ArmorySource, guid: number, language: "es" | "en" | "pt"): Promise<ArmoryProfile | null | undefined> {
  if (source !== "new") return null;
  const snapshot = await readArmorySnapshot();
  if (!snapshot) return undefined;
  const row = snapshot.rows.find(r => r.source === source && Number(r.guid) === guid);
  if (!row) return null;
  const equipment = Array.isArray(row.equipment) ? row.equipment as Row[] : [];
  return { character: publicCharacter(row), equipment: publicEquipment(equipment,language), stats: publicStats(row.stats as Row | undefined), appearance: publicAppearance(row.appearance,equipment), transmogs: publicTransmogs(row.transmogs,equipment,language), fetchedAt: snapshot.exportedAt, snapshot: { exportedAt: snapshot.exportedAt, availableCharacters: snapshot.rows.filter(r => r.source === "new").length, ...(typeof row.transmogExportedAt === "string" ? { transmogExportedAt: row.transmogExportedAt } : {}) } };
}
