export const statKeys = ["maxhealth", "strength", "agility", "stamina", "intellect", "spirit", "armor", "attackPower", "rangedAttackPower", "spellPower", "resilience", "blockPct", "dodgePct", "parryPct", "critPct", "rangedCritPct", "spellCritPct"] as const;
export type StatKey = typeof statKeys[number];
export type CharacterStats = Record<StatKey, number | null>;
export type ArmorySource = "original" | "new";
export type ArmoryCharacter = { source: ArmorySource; id: number; name: string; race: number; classId: number; level: number; guild: string | null };
export type ArmoryItem = { slot: number; entry: number; displayId?: number | null; name: string | null; description: string | null; quality: number | null; itemLevel: number | null; requiredLevel: number | null; armor: number | null; delay: number | null; damageMin: number | null; damageMax: number | null; stats: { type: number; value: number }[] };
export type ArmoryAppearance = {
  race: number; gender: 0 | 1; classId: number; skin: number; face: number; hairStyle: number; hairColor: number; facialStyle: number;
  showHelm: boolean; showCloak: boolean;
  items: { slot: number; itemEntry: number; displayId: number; inventoryType: number; enchant: number }[];
  preview?: { base: boolean; savedAt?: string; incomplete: boolean };
};
export type ArmoryTransmog = { slot: number; entry: number; appearanceEntry: number; displayId: number; inventoryType: number; name: string | null };
export type ArmorySnapshot = { exportedAt: string; availableCharacters: number; transmogExportedAt?: string };
export type RealmPopulation = { total: number; factions: {alliance: number; horde: number; unknown: number}; races: {id: number; count: number}[]; classes: {id: number; count: number}[] };
export type RealmDemographics = { current: RealmPopulation; community: RealmPopulation };
export type ArmoryListing = { accounts: number; characters: number; matches: number; page: number; pageSize: number; results: ArmoryCharacter[]; fetchedAt: string; snapshot?: ArmorySnapshot; demographics?: RealmDemographics };
export type ArmoryProfile = { character: ArmoryCharacter; equipment: ArmoryItem[]; stats: CharacterStats | null; appearance?: ArmoryAppearance | null; transmogs?: ArmoryTransmog[] | null; fetchedAt: string; snapshot?: ArmorySnapshot };
