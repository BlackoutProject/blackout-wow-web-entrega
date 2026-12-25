import assert from 'node:assert/strict';
import { test } from 'node:test';
import { donorClassification, isClassAllowed, parseDonorCatalog } from '../src/lib/donor/catalog.ts';
import { accountCharacters, compareItems, compareOutfits, donorOutfit, donorSets, fitSet, itemSlots, matchesCharacter, optionsBySlot, outfitEquipment, togglePiece, tryAppearance, tryOutfit } from '../src/lib/donor/showroom.ts';
import { accountIdentities, currentChoices } from '../src/lib/donor/roster.ts';

test('all compatible variants appear even with one shared model and no complete set',()=>{
  const helm={inventoryType:1,displayId:64692,allowableClass:2,allowableRace:-1,requiredLevel:255};
  const player={classId:2,race:10,level:255};
  const catalog=[...Array.from({length:3},(_,i)=>({...helm,entry:i+1})),
    {...helm,entry:4,allowableClass:32},{...helm,entry:5,requiredLevel:256},
    {...helm,entry:6,allowableRace:1},{...helm,entry:7,inventoryType:3}];
  const options=optionsBySlot(catalog.filter(i=>matchesCharacter(i,player)),[{slot:0,entry:2}]);
  assert.deepEqual(options.get(0).map(i=>i.entry),[1,3,2]);
  assert.deepEqual(options.get(2).map(i=>i.entry),[7]);
});

test('paired slots prioritize alternatives to the piece in the chosen slot only',()=>{
  for(const [inventoryType,first] of [[11,10],[12,12],[13,15]]) {
    const options=optionsBySlot([1,2].map(entry=>({inventoryType,entry})),
      [{slot:first,entry:1},{slot:first+1,entry:2}]);
    assert.deepEqual(options.get(first).map(i=>i.entry),[2,1]);
    assert.deepEqual(options.get(first+1).map(i=>i.entry),[1,2]);
  }
});

test('only complete armor families can be tried together, preserving other fitted slots',()=>{
  const family = name => [1,3,5,6,7,8,9,10].map(inventoryType => ({
    inventoryType, displayId:1, name:"Blackout-WoW Donor " + name + "'s gear",
  }));
  const good = family('Moonkeeper');
  const pairs = donorSets([...good, ...family('Wildstalker').slice(1)]);
  assert.deepEqual(pairs.map(([name])=>name),['Moonkeeper']);
  assert.deepEqual(donorSets([...good,good[0]]),[]);
  const fitted = fitSet([{slot:0},{slot:16}],pairs[0][1]);
  assert.deepEqual(fitted.map(piece=>piece.slot),[16,0,2,4,5,6,7,8,9]);
});

test('only current realm matches survive old IDs, duplicate names, and malformed account rows',()=>{
  const ids = accountIdentities([
    {id:3,name:'Legacy',source:'original'}, {id:'3',name:'pewpewpain',level:1},
    {guid:10,name:'Druidmasters',source:'new'}, {id:118,name:'Acid',source:'original'},
    null, {id:15,name:'Other'}, {id:8,name:'Test'}, {id:6,name:'Sera'},
  ]);
  assert.deepEqual(currentChoices(ids,[
    {source:'original',guid:3,name:'pewpewpain',level:22},
    {source:'new',guid:3,name:'Pewpewpain',level:255,account:5},
    {source:'new',guid:10,name:'Druidmasters',level:255},
    {source:'new',guid:118,name:'Acid',level:255},
    {source:'new',guid:15,name:'Renamed',level:255},
    {source:'new',guid:18,name:'Test',level:255},
    {source:'new',guid:6,name:'Séra',level:255},
  ]),[{id:3,name:'Pewpewpain',level:255},{id:10,name:'Druidmasters',level:255}]);
});

const row = { entry:421092,template_entry:421092,name:"Blackout-WoW Donor Soulbinder's Cowl",display_id:64224,item_class:4,item_subclass:1,inventory_type:1,allowable_class:256,allowable_race:-1,container_slots:0,quality:4,item_level:36,required_level:255,armor:0,delay:0,dmg_min1:0,dmg_max1:0,stats_count:2,
  ...Object.fromEntries(Array.from({length:10},(_,i)=>[[`stat_type${i+1}`,0],[`stat_value${i+1}`,0]]).flat()),
  ...Object.fromEntries(Array.from({length:5},(_,i)=>[[`spellid_${i+1}`,0],[`spelltrigger_${i+1}`,0]]).flat()),
  stat_type1:5,stat_value1:163296,stat_type2:1,stat_value2:39519158 };
const catalog = items => ({version:1,exportedAt:'2026-12-08T12:06:29Z',items});

test('a fresh Donor trial strips gear and transmogs only from the preview',()=>{
  const [item]=parseDonorCatalog(catalog([row])).items;
  const profile={character:{classId:9,race:5,level:255},equipment:[{...item,slot:0,entry:900}],
    appearance:{race:5,showHelm:false,preview:{savedAt:'2026-12-01'},items:[{slot:0,itemEntry:900,displayId:123}]},
    transmogs:[{slot:0,appearanceEntry:98,displayId:432}]};
  const original=structuredClone(profile);
  const empty=donorOutfit(profile,[]);
  assert.deepEqual(empty.equipment,[]);
  assert.deepEqual(empty.appearance.items,[]);
  assert.equal(empty.appearance.preview,undefined);
  const head={slot:0,item},ring={slot:10,item:{...item,entry:24,inventoryType:11}};
  const trial=donorOutfit(profile,[head,ring,{slot:3,item},{slot:0,item:{...item,allowableClass:1}}]);
  assert.deepEqual(trial.equipment.map(i=>i.entry),[item.entry,24]);
  assert.equal(trial.appearance.showHelm,true);
  assert.deepEqual(trial.appearance.items,[{slot:0,itemEntry:item.entry,displayId:item.displayId,inventoryType:1,enchant:0}]);
  const alt={slot:0,item:{...item,entry:43}};
  const updated=togglePiece([head,ring],alt);
  assert.deepEqual(updated,[ring,alt]);
  assert.deepEqual(togglePiece(updated,alt),[ring]);
  assert.deepEqual(profile,original);
});

test('the comparison totals only selected pieces, including gains, losses and weapon DPS',()=>{
  const helm={slot:0,armor:12,stats:[{type:3,value:7},{type:3,value:2}]};
  const sword={slot:15,armor:0,stats:[{type:4,value:8}],damageMin:20,damageMax:40,delay:2000};
  const trial=[{slot:2,armor:5,stats:[{type:4,value:3},{type:5,value:11}]}];
  const rows=compareOutfits([helm,sword],trial);
  assert.deepEqual(rows.map(r=>[r.key,r.current,r.candidate,r.delta]),[
    ['armor',12,5,-7],['stat:3',9,0,-9],['stat:4',8,3,-5],['stat:5',0,11,11],['dps:15',15,0,-15]
  ]);
  assert.ok(compareOutfits([helm,sword],[]).every(row=>row.candidate===0));
  assert.ok(compareOutfits([helm,sword],[helm,sword]).every(row=>row.delta===0));
  const fraction={...sword,damageMin:692794,damageMax:692796,delay:1600};
  const loss=compareOutfits([fraction],[]).find(r=>r.key==='dps:15');
  assert.equal(loss.current,432996.88);
  assert.equal(loss.delta,-432996.88);
});

test('gear trials work without a model and never mutate equipped items or add incompatible gear',()=>{
  const [item]=parseDonorCatalog(catalog([row])).items;
  const current={...item,entry:900,slot:0};
  const profile={character:{classId:9,race:5,level:255},equipment:[current],appearance:null};
  const tried=outfitEquipment(profile,[{item,slot:0},{item,slot:1}]);
  assert.equal(tried.length,1);
  assert.equal(tried[0].entry,item.entry);
  assert.equal(profile.equipment[0].entry,900);
  assert.deepEqual(outfitEquipment(profile,[{item:{...item,allowableClass:1},slot:0}]),[current]);
});

test('showroom filters actual class, race and required level',()=>{
  const [item]=parseDonorCatalog(catalog([row])).items;
  const character={source:'new',id:238,name:'Dummy',classId:9,race:5,level:255,guild:null};
  assert.ok(matchesCharacter(item,character));
  assert.equal(matchesCharacter(item,{...character,classId:2}),false);
  assert.equal(matchesCharacter(item,{...character,level:254}),false);
  assert.equal(matchesCharacter({...item,allowableRace:1},character),false);
  assert.ok(matchesCharacter({...item,allowableRace:16},character));
  assert.equal(matchesCharacter({...item,requiredLevel:null},character),false);
  assert.deepEqual(itemSlots({...item,inventoryType:11}),[10,11]);
  assert.deepEqual(itemSlots({...item,inventoryType:22}),[16]);
});

test('trial changes only the selected slot and retains other real transmogs without mutating gear',()=>{
  const [item]=parseDonorCatalog(catalog([row])).items;
  const profile={character:{source:'new',id:238,name:'Dummy',classId:9,race:5,level:255,guild:null},equipment:[item],stats:null,appearance:{race:5,gender:0,classId:9,skin:0,face:0,hairStyle:0,hairColor:0,facialStyle:0,showHelm:true,showCloak:true,items:[{slot:0,itemEntry:1,displayId:2,inventoryType:1,enchant:3},{slot:2,itemEntry:10,displayId:20,inventoryType:3,enchant:30}]},transmogs:[{slot:2,entry:10,appearanceEntry:100,displayId:200,inventoryType:3,name:'Transmog'}]};
  const snapshot=structuredClone(profile), trial=tryAppearance(profile,item,0);
  assert.equal(trial.items[0].displayId,item.displayId);assert.equal(trial.items[0].enchant,0);
  assert.equal(trial.items[1].displayId,200);assert.equal(trial.items[1].enchant,30);
  assert.deepEqual(profile,snapshot);
  assert.equal(tryAppearance(profile,item,16),null);
  assert.equal(tryAppearance({...profile,character:{...profile.character,classId:1}},item,0),null);
  const shoulders={...item,entry:421093,displayId:12345,inventoryType:3};
  const outfit=tryOutfit(profile,[{item,slot:0},{item:shoulders,slot:2}]);
  assert.equal(outfit.items[0].displayId,item.displayId);
  assert.equal(outfit.items[1].displayId,12345);
  assert.equal(outfit.items[1].enchant,0);
  assert.deepEqual(profile,snapshot);
  assert.equal(tryOutfit(profile,[{item,slot:16}]),null);
  assert.equal(tryOutfit(profile,[]).items[1].displayId,200);
  const hidden={...profile,appearance:{...profile.appearance,showHelm:false,showCloak:false}};
  const helm=tryOutfit(hidden,[{item,slot:0}]);
  assert.equal(helm.showHelm,true);
  assert.equal(helm.showCloak,false);
  assert.equal(tryOutfit(hidden,[{item:{...item,inventoryType:16},slot:14}]).showCloak,true);
  assert.equal(hidden.appearance.showHelm,false);
});

test('comparison includes lost stats and DPS, and does not invent missing item attributes',()=>{
  const [item]=parseDonorCatalog(catalog([row])).items;
  const current={...item,stats:[{type:3,value:100},{type:5,value:200000}]};
  const rows=compareItems(current,item);
  assert.equal(rows.find(r=>r.statType===3).delta,-100);
  assert.equal(rows.find(r=>r.statType===5).delta,163296-200000);
  assert.equal(compareItems({...current,name:null},item),null);
  assert.equal(compareItems(undefined,item).find(r=>r.statType===1).current,0);
  assert.equal(compareItems({...current,damageMin:100,damageMax:200,delay:2000},{...item,damageMin:200,damageMax:400,delay:2000}).find(r=>r.key==='dps').delta,75);
});

test('account selector accepts only known identities and excludes unrelated account fields',()=>{
  assert.deepEqual(accountCharacters([{id:238,name:'Dummy',level:255,email:'private',token:'private'}]),[{id:238,name:'Dummy',level:255}]);
  for(const rows of [null,{},[{id:'238',name:'Dummy',level:255}],[{id:1,name:'A',level:1},{id:1,name:'B',level:1}]])assert.throws(()=>accountCharacters(rows));
});

test('preserves actual attributes and icons, and excludes arbitrary private fields',()=>{
  const [item]=parseDonorCatalog(catalog([{...row,account:9,email:'private',spellid_2:1040035,spelltrigger_2:1}])).items;
  assert.equal(item.displayId,64224);assert.equal(item.requiredLevel,255);assert.equal(item.price,5);
  assert.deepEqual(item.stats,[{type:5,value:163296},{type:1,value:39519158}]);
  assert.deepEqual(item.effects,[{id:1040035,trigger:1}]);
  assert.doesNotMatch(JSON.stringify(item),/private|account|email/);
});
test('catalog retains separate objects sharing an equipment slot',()=>{
  const items=parseDonorCatalog(catalog([row,{...row,entry:421100,template_entry:421100,allowable_class:128}])).items;
  assert.equal(items.length,2);assert.equal(items[1].entry,421100);
});
test('class restrictions use bit masks including custom classes',()=>{
  assert.ok(isClassAllowed(35,1));assert.ok(isClassAllowed(35,2));assert.ok(isClassAllowed(35,6));assert.equal(isClassAllowed(35,3),false);
  for(const [mask,id] of [[512,10],[1024,11],[2048,12],[4096,13]]){assert.ok(isClassAllowed(mask,id));assert.equal(isClassAllowed(mask,9),false);}
  assert.ok(isClassAllowed(-1,13));for(const id of [0,14,1.5,NaN])assert.equal(isClassAllowed(-1,id),false);
});
test('prices follow confirmed categories, never token names or missing prices',()=>{
  assert.deepEqual(donorClassification(421201,2,13),{category:'weapons',price:15});
  assert.deepEqual(donorClassification(421214,4,28),{category:'relics',price:15});
  assert.deepEqual(donorClassification(900301,15,0),{category:'mounts',price:5});
  for(const entry of [60030,60031,70071,70099])assert.deepEqual(donorClassification(entry,15,0),{category:'tokens',price:null});
  for(const [entry,cls,slot] of [[421188,1,18],[421175,4,14],[421229,4,23],[999999,15,0]])assert.equal(donorClassification(entry,cls,slot).price,null);
});
test('invalid exports, duplicate identities and invalid masks are rejected',()=>{
  for(const bad of [null,{},catalog([]),catalog([row,row]),catalog([{...row,allowable_class:null}]),catalog([{...row,stats_count:11}]),catalog([{...row,stat_value1:'163296'}]),catalog([{...row,template_entry:0}])]) assert.throws(()=>parseDonorCatalog(bad));
});
