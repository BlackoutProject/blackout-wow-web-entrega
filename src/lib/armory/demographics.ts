import type { RealmDemographics, RealmPopulation } from "./types";
import { ArmoryError } from "./protocol";

type Group = {source: unknown; race: unknown; class_id: unknown; amount: unknown};
const alliance = new Set([1,3,4,7,11]);
const horde = new Set([2,5,6,8,10]);

/** Aggregate only public character groups; unknown custom races never get an invented faction. */
export function realmDemographics(groups: Group[]): RealmDemographics {
  function summarize(current: boolean): RealmPopulation {
    let total = 0;
    const factions = {alliance: 0, horde: 0, unknown: 0};
    const races = new Map<number,number>(), classes = new Map<number,number>();
    for (const row of groups) {
      if (row.source !== "new" && row.source !== "original") throw new ArmoryError("unavailable",503);
      if (current && row.source !== "new") continue;
      const race = Number(row.race), classId = Number(row.class_id), amount = Number(row.amount);
      if (![race,classId,amount].every(Number.isSafeInteger) || race <= 0 || classId <= 0 || amount < 0 || !Number.isSafeInteger(total + amount)) throw new ArmoryError("unavailable",503);
      total += amount;
      factions[alliance.has(race) ? "alliance" : horde.has(race) ? "horde" : "unknown"] += amount;
      races.set(race, (races.get(race) || 0) + amount);
      classes.set(classId, (classes.get(classId) || 0) + amount);
    }
    const distribution = (values: Map<number,number>) => [...values].map(([id,count]) => ({id,count})).sort((a,b) => b.count-a.count || a.id-b.id);
    return {total, factions, races: distribution(races), classes: distribution(classes)};
  }
  return {current: summarize(true), community: summarize(false)};
}
