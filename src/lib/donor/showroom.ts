import type { ArmoryAppearance, ArmoryCharacter, ArmoryItem, ArmoryProfile } from "../armory/types";
import { appearanceWithTransmogs } from "../armory/transmog";
import { isClassAllowed, type DonorItem } from "./catalog";

const slots: Record<number, number[]> = {1:[0],2:[1],3:[2],4:[3],5:[4],6:[5],7:[6],8:[7],9:[8],10:[9],11:[10,11],12:[12,13],13:[15,16],14:[16],15:[17],16:[14],17:[15,16],19:[18],20:[4],21:[15],22:[16],23:[16],25:[17],26:[17],28:[17]};
export const itemSlots = (item: DonorItem): number[] => slots[item.inventoryType] ?? [];

// Use individual templates, not full sets or display IDs. A single appearance
// can be shared by multiple builds, and paired slots have independent gear.
export function optionsBySlot(compatible: DonorItem[], equipment: ArmoryItem[]) {
  const worn = new Map(equipment.map(item => [item.slot, item.entry]));
  const options = new Map<number, DonorItem[]>();
  for (const item of compatible) {
    for (const slot of itemSlots(item)) {
      const group = options.get(slot) ?? [];
      group.push(item);
      options.set(slot, group);
    }
  }
  for (const [slot, group] of options) {
    const current = worn.get(slot);
    group.sort((a, b) => Number(a.entry === current) - Number(b.entry === current) || a.entry - b.entry);
  }
  return options;
}

/** Published template requirements only; custom proficiency/talent rules remain in-game. */
export function matchesCharacter(item: DonorItem, character: ArmoryCharacter) {
  return isClassAllowed(item.allowableClass, character.classId) &&
    Number.isInteger(character.race) && character.race >= 1 && character.race <= 32 &&
    (item.allowableRace === -1 || (item.allowableRace & (1 << (character.race - 1))) !== 0) &&
    item.requiredLevel !== null && character.level >= item.requiredLevel;
}

export function tryAppearance(profile: ArmoryProfile, item: DonorItem, slot: number): ArmoryAppearance | null {
  if (!profile.appearance || !itemSlots(item).includes(slot) || !matchesCharacter(item, profile.character) || !item.displayId) return null;
  const base = appearanceWithTransmogs(profile.appearance, profile.transmogs ?? []);
  // A new trial item has no enchant; other equipped pieces retain their actual transmogs.
  return {...base, showHelm: slot === 0 || base.showHelm, showCloak: slot === 14 || base.showCloak,
    items:[...base.items.filter(i=>i.slot!==slot), {slot,itemEntry:item.entry,displayId:item.displayId,inventoryType:item.inventoryType,enchant:0}].sort((a,b)=>a.slot-b.slot)};
}

export type ComparisonRow = {key:string; statType?:number; current:number; candidate:number; delta:number};
export type FittingPiece = { item: DonorItem; slot: number };
const armorSlots = [0, 2, 4, 5, 6, 7, 8, 9];

// Only offer complete, unambiguous families from the compatible catalog.
export function donorSets(available: DonorItem[]) {
  const families = new Map<string, FittingPiece[]>();
  for (const item of available) {
    const [slot] = itemSlots(item);
    const name = item.name?.match(/^Blackout-WoW Donor (.+?)['’]s /i)?.[1];
    if (!name || !armorSlots.includes(slot) || !item.displayId) continue;
    const family = families.get(name) ?? [];
    family.push({ slot, item });
    families.set(name, family);
  }
  return [...families].filter(([, pieces]) => pieces.length === armorSlots.length &&
    armorSlots.every(slot => pieces.some(piece => piece.slot === slot)));
}

export function fitSet(previous: FittingPiece[], armor: FittingPiece[]) {
  return [...previous.filter(piece => !armorSlots.includes(piece.slot)), ...armor];
}

export function outfitEquipment(profile: ArmoryProfile, pieces: FittingPiece[]) {
  const slots = new Map(profile.equipment.map(item => [item.slot, item]));
  for (const {item,slot} of pieces) {
    if (!itemSlots(item).includes(slot) || !matchesCharacter(item, profile.character)) continue;
    slots.set(slot, {...item,slot});
  }
  return [...slots.values()];
}
/** Preview several pieces together; equipped items and their stats remain untouched. */
export function tryOutfit(profile: ArmoryProfile, pieces: FittingPiece[]): ArmoryAppearance | null {
  if (!profile.appearance) return null;
  const result = appearanceWithTransmogs(profile.appearance, profile.transmogs ?? []);
  const items = new Map(result.items.map(item => [item.slot, item]));
  for (const piece of pieces) {
    const trial = tryAppearance(profile, piece.item, piece.slot);
    const replacement = trial?.items.find(item => item.slot === piece.slot);
    if (!replacement) return null;
    items.set(piece.slot, replacement);
  }
  return { ...result, showHelm: result.showHelm || pieces.some(p => p.slot === 0),
    showCloak: result.showCloak || pieces.some(p => p.slot === 14),
    items: [...items.values()].sort((a, b) => a.slot - b.slot) };
}
export function compareItems(current: ArmoryItem | undefined, candidate: DonorItem): ComparisonRow[] | null {
  if (current && !current.name) return null; // Missing template is not an empty slot.
  const values = (item?: ArmoryItem) => {
    const result = new Map<number,number>();
    for (const stat of item?.stats ?? []) result.set(stat.type,(result.get(stat.type)??0)+stat.value);
    return result;
  };
  const before=values(current), after=values(candidate);
  const rows: ComparisonRow[]=[...new Set([...before.keys(),...after.keys()])].sort((a,b)=>a-b).map(type=>({key:`stat:${type}`,statType:type,current:before.get(type)??0,candidate:after.get(type)??0,delta:(after.get(type)??0)-(before.get(type)??0)}));
  if (candidate.armor!==null && (!current || current.armor!==null) && (candidate.armor || current?.armor)) rows.push({key:"armor",current:current?.armor??0,candidate:candidate.armor,delta:candidate.armor-(current?.armor??0)});
  const dps=(item?:ArmoryItem) => !item ? 0 : item.damageMin!==null && item.damageMax!==null && item.delay!==null ? item.delay>0 ? (item.damageMin+item.damageMax)/2/(item.delay/1000) : item.damageMax===0 ? 0 : null : null;
  const oldDps=dps(current), newDps=dps(candidate);
  if(oldDps!==null && newDps!==null && (oldDps || newDps)) rows.push({key:"dps",current:oldDps,candidate:newDps,delta:newDps-oldDps});
  return rows;
}

export type CharacterChoice = {id:number;name:string;level:number};
export function accountCharacters(value: unknown): CharacterChoice[] {
  if (!Array.isArray(value) || value.length>1000) throw new Error("invalid_characters");
  const seen=new Set<number>();
  return value.map(row=>{
    if(!row || !Number.isSafeInteger(row.id) || row.id<1 || typeof row.name!=="string" || !row.name || !Number.isInteger(row.level) || row.level<1 || seen.has(row.id)) throw new Error("invalid_characters");
    seen.add(row.id); return {id:row.id,name:row.name,level:row.level};
  });
}
