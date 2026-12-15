import type { CharacterChoice } from "./showroom";

export const characterName = (name: string) => name.trim().normalize("NFC").toLowerCase();

// Account IDs may overlap across realms. Only keep identities from the account
// response, then take names and levels from the current Blackout roster.
export function accountIdentities(value: unknown) {
  if (!Array.isArray(value) || value.length > 1000) throw new Error("invalid_roster");
  const identities = new Map<number, Set<string>>();
  for (const row of value) {
    if (!row || (row.source != null && row.source !== "new")) continue;
    const raw = row.guid ?? row.id;
    if ((typeof raw !== "number" && typeof raw !== "string") || !/^[1-9]\d{0,9}$/.test(String(raw))
        || Number(raw) > 4294967295 || typeof row.name !== "string" || !row.name.trim()) continue;
    const names = identities.get(Number(raw)) ?? new Set<string>();
    names.add(characterName(row.name));
    identities.set(Number(raw), names);
  }
  return identities;
}

export function currentChoices(identities: Map<number, Set<string>>, rows: {
  source: string; guid: number; name: string; level: number;
}[]): CharacterChoice[] {
  return rows.filter(row => row.source === "new" && identities.get(row.guid)?.has(characterName(row.name)))
    .map(({ guid, name, level }) => ({ id: guid, name, level }));
}
