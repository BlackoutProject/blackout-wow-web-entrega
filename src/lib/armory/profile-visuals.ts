import "server-only";
import archive from "@/data/armory-visuals.json";
import { publicAppearance } from "./appearance";
import { publicTransmogs } from "./transmog";
import type { ArmoryAppearance } from "./types";

type Row = Record<string, unknown>;
type Saved = {
  name: string;
  body: Omit<ArmoryAppearance, "items" | "preview" | "gender"> & { gender: number };
  enchants: number[][];
  transmogs: unknown[];
};
const library: { date: string; profiles: Record<string, Saved>; displays: Record<string, number> } = archive;

export function displayForEntry(entry: unknown) {
  return library.displays[String(entry)];
}

// Only reuse cosmetic data when identity still matches the public roster.
// The original item, stats, and inventory always come from the current character.
export function profileVisuals(
  character: Row, equipment: Row[], liveBody: Row | undefined, liveChanges: Row[] | null, language: "es" | "en" | "pt",
) {
  const { race, gender, class_id: classId } = character;
  const known = character.source === "new" && (gender === 0 || gender === 1)
    && [1,2,3,4,5,6,7,8,10,11].includes(Number(race)) && Number(classId) > 0;
  const record = known ? library.profiles[String(character.guid)] : undefined;
  const saved = record && record.name === character.name && record.body.race === race
    && record.body.gender === gender && record.body.classId === classId ? record : undefined;
  let savedEnchant = false;
  const gear = equipment.map(item => {
    const enchant = item.enchant_id ?? saved?.enchants.find(([slot, entry]) => slot === item.slot && entry === item.entry)?.[2];
    if (item.enchant_id == null && enchant) savedEnchant = true;
    return {
      ...item, display_id: item.display_id ?? displayForEntry(item.entry), enchant_id: enchant ?? 0,
    };
  });
  const transmogs = publicTransmogs(liveChanges ?? saved?.transmogs, gear, language);
  const live = publicAppearance(liveBody, gear);
  const base = !live && !saved;
  const appearance = live ?? (known ? publicAppearance(saved?.body ?? {
    race, gender, classId, skin: 0, face: 0, hairStyle: 0, hairColor: 0, facialStyle: 0, showHelm: true, showCloak: true,
  }, gear) : null);
  const incomplete = equipment.some(item => ![1,10,11,12,13].includes(Number(item.slot))
    && !appearance?.items.some(visual => visual.slot === item.slot));
  // Do not present an unequipped model if none of its visible items can be shown.
  if (!appearance || (incomplete && !appearance.items.length)) return { gear, appearance: null, transmogs };
  const savedAt = saved && (!live || !liveChanges || savedEnchant) ? library.date : undefined;
  if (base || savedAt || incomplete) appearance.preview = { base, savedAt, incomplete };
  return { gear, appearance, transmogs };
}
