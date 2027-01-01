// Frozen by the realm owner after the UTC close. Never infer a payout from a live list.
// Permanent record. Receipt readers must still recognize this when the featured podium changes.
export const december2026Podium = {
  month: "2026-12",
  winners: [
    { rank: 1, guid: "10", name: "Druidmasters", score: "741", tokens: 300 },
    { rank: 2, guid: "493", name: "Tsunadet", score: "571", tokens: 200 },
    { rank: 3, guid: "163", name: "Ivy", score: "402", tokens: 100 },
  ],
} as const;

export const votePodium = december2026Podium;
export const podiumLabel = {
  es: ["Podio de votación", "Premio de votación"],
  en: ["Top voters", "Voting prize"],
  pt: ["Vencedores da votação", "Prêmio de votação"],
  it: ["Migliori votanti", "Premio di voto"],
  fr: ["Meilleurs votants", "Récompense de vote"],
  de: ["Top-Voter", "Abstimmungsprämie"],
  ru: ["Лидеры голосования", "Награда за голосование"],
} as const;
export function podiumMonth(language: string, month: string) {
  return new Intl.DateTimeFormat(language === "pt" ? "pt-BR" : language,
    { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(month+"-01T00:00:00Z"));
}
