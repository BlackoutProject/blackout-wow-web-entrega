// Blackout creature_template.entry IDs. Gaps in the custom ranges are intentional.
export const worldBossEntries = [
  50800, 50801, 50802, 50803, 50804, 50805,
  50806, 50807, 50821, 50969, 2000000, 2000003,
  2000004, 2000005, 2000006, 2000007, 2000008, 2000009,
  2000010, 2000011, 2000012, 2000013, 2000014, 2000015,
  2000016, 2000017, 2000018, 2000019, 2000020, 2000021,
  2000022, 2000023, 2000024, 2000025, 2000026, 2000027,
  2000104, 2000105, 2000106, 2000107, 2000108, 2000109,
  2000110, 2000111, 2000112, 2000113,
] as const;

// Names from the realm's creature_template export. Keep the ID when no label is available.
const names: Partial<Record<typeof worldBossEntries[number], string>> = {
  50800: "Goku",
  50801: "Vegeta",
  50802: "Gohan",
  50803: "Goku Super Saiyan Blue",
  50804: "Vegeta Super Saiyan Blue",
  50805: "Son Goku",
  50806: "Goku Super Saiyan Red",
  50807: "Gohan Super Saiyan",
  50821: "Shrek",
  50969: "Anakin Skywalker",
  2000000: "Sir Malstron",
  2000003: "Abyssal Lightbreaker",
  2000004: "Infernal Shadowseer",
  2000005: "Voidfire Colossus",
  2000006: "Shadowflame Ravager",
  2000007: "Celestial Warbringer",
  2000008: "Dreadnova Tyrant",
  2000009: "Eclipse Soulcrusher",
  2000010: "Astral Deathcaller",
  2000011: "Oblivion Stormlord",
  2000012: "Chaosborn Annihilator",
  2000013: "Nethercore Destroyer",
  2000014: "Darkstar Executioner",
  2000015: "Hellforged Bloodlord",
  2000016: "Ruinborn Devourer",
  2000017: "Fallen Titan of War",
  2000018: "Bloodmoon Cataclysm",
  2000019: "Stormvoid Behemoth",
  2000020: "Ashen Worldbreaker",
  2000021: "Eternal Dreadlord",
  2000022: "Cosmic Doomreaver",
  2000023: "Phantom Starforged",
  2000024: "Omega Voidking",
  2000025: "Apocalypse Herald",
  2000026: "Oblivion Prime",
  2000027: "Final Eclipse Titan",
};

export function worldBossName(entry: number) {
  return names[entry as typeof worldBossEntries[number]] ?? `World Boss #${entry}`;
}
