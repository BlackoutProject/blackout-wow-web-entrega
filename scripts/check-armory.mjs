import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { directoryQuery, normalizeArmoryName, parseSearch, parseGuid, parseSource, publicCharacter, publicStats, publicEquipment, armoryFailure } from '../src/lib/armory/protocol.ts';
import { armoryCopy } from '../src/lib/armory/copy.ts';
import { startArmoryPolling, ARMORY_REFRESH_MS } from '../src/lib/armory/refresh.ts';
import { publicAppearance } from '../src/lib/armory/appearance.ts';
import { publicTransmogs, appearanceWithTransmogs } from '../src/lib/armory/transmog.ts';
import { realmDemographics } from '../src/lib/armory/demographics.ts';
import { fetchRealmStatus } from '../src/lib/realm-public.ts';
import { bodyAtlasSize, portraitPixelRatio, refineSurface, SurfaceCache } from '../src/lib/armory/render-quality.ts';

test('small base skins do not downsample face, tabard and equipment layers', () => {
  for (const [race, sex, tint] of [['human','male','16'], ['orc','male','43'], ['scourge','male','16'], ['troll','female','00']]) {
    const base=`character/${race}/${sex}/${race}${sex}skin00_${tint}`;
    assert.deepEqual(bodyAtlasSize(base+'.blp',128,128),{width:512,height:512});
    assert.deepEqual(bodyAtlasSize(base+'.blp',1024,1024),{width:1024,height:1024});
    assert.deepEqual(bodyAtlasSize(base+'_extra.blp',128,128),{width:128,height:128});
  }
  assert.deepEqual(bodyAtlasSize('character/human/male/humanmalenakedpelvisskin00_16.blp',256,128),{width:256,height:128});
  assert.deepEqual(bodyAtlasSize('item/objectcomponents/weapon/sword.blp',128,128),{width:128,height:128});
});

test('portrait renders at high density within memory and hardware limits', () => {
  assert.equal(portraitPixelRatio(758,570,1,8192),2);
  assert.equal(portraitPixelRatio(390,400,1,8192,true),3);
  const still = portraitPixelRatio(758,570,1,8192,true);
  assert.ok(still>2 && Math.floor(758*still)*Math.floor(570*still)<=2_100_000);
  assert.equal(portraitPixelRatio(349,470,3,8192),3);
  assert.equal(portraitPixelRatio(320,480,4,8192),3);
  assert.equal(portraitPixelRatio(0,0,3,8192),1);
  assert.equal(portraitPixelRatio(2000,200,2,2048),1.024);
  const scale=portraitPixelRatio(1080,900,3,8192);
  assert.ok(Math.floor(1080*scale)*Math.floor(900*scale)<=2_100_000);
});

test('outfit changes reuse recent pixels within a fixed budget', () => {
  const cache = new SurfaceCache(12);
  const small = {width:1,height:1,data:new Uint8Array(4)};
  const large = {width:2,height:1,data:new Uint8Array(8)};
  cache.set('face',small);
  cache.set('helm',large);
  assert.equal(cache.get('face'),small);
  cache.set('boots',small);
  assert.equal(cache.get('helm'),undefined);
  assert.equal(cache.get('face'),small);
  cache.set('boots',large);
  assert.equal(cache.get('face'),small);
  assert.equal(cache.get('boots'),large);
  cache.set('armor',{width:2,height:2,data:new Uint8Array(16)});
  assert.equal(cache.get('armor'),undefined);
  assert.equal(cache.get('boots'),large);
});

test('armor detail preserves flat colors, alpha and cutout borders', () => {
  const panel=new Uint8ClampedArray(3*3*4).fill(255);
  for(let i=0;i<panel.length;i+=4) panel.set([80,90,100],i);
  const flat=panel.slice();
  refineSurface(panel,3,3);
  assert.deepEqual(panel,flat);
  panel.set([120,130,140],16);
  panel[7]=0;
  const cutout=panel.slice();
  refineSurface(panel,3,3);
  assert.deepEqual(panel,cutout);
  panel[7]=255;
  refineSurface(panel,3,3);
  assert.deepEqual([...panel.slice(16,20)],[132,142,152,255]);
});

test('realm census keeps current and historical populations separate, including custom classes and unknown races', () => {
  const result=realmDemographics([
    {source:'new',race:1,class_id:2,amount:2}, {source:'new',race:2,class_id:13,amount:3},
    {source:'original',race:1,class_id:2,amount:7}, {source:'new',race:99,class_id:13,amount:1},
  ]);
  assert.equal(result.current.total,6);assert.equal(result.community.total,13);
  assert.deepEqual(result.current.factions,{alliance:2,horde:3,unknown:1});
  assert.deepEqual(result.community.factions,{alliance:9,horde:3,unknown:1});
  for(const scope of Object.values(result)) {
    assert.equal(Object.values(scope.factions).reduce((a,b)=>a+b,0),scope.total);
    for(const key of ['races','classes'])assert.equal(scope[key].reduce((a,b)=>a+b.count,0),scope.total);
  }
  assert.deepEqual(realmDemographics([]).current,{total:0,factions:{alliance:0,horde:0,unknown:0},races:[],classes:[]});
  for(const row of [{source:'private',race:1,class_id:1,amount:1},{source:'new',race:1,class_id:1,amount:-1},{source:'new',race:0,class_id:1,amount:1},{source:'new',race:1,class_id:1,amount:Number.MAX_SAFE_INTEGER+1}])assert.throws(()=>realmDemographics([row]));
});

test('realm status distinguishes zero online players from unavailable data and exposes only public fields', async () => {
  const original=globalThis.fetch;
  try {
    globalThis.fetch=async()=>Response.json({realmStatus:'ONLINE',playersOnline:0,checkedAt:'2026-12-12T10:00:00Z',privateValue:'never return'});
    assert.deepEqual(await fetchRealmStatus('https://realm.invalid'),{realmStatus:'ONLINE',playersOnline:0,checkedAt:'2026-12-12T10:00:00Z'});
    for(const payload of [{realmStatus:'UNKNOWN',playersOnline:2},{realmStatus:'ONLINE',playersOnline:-1},{realmStatus:'ONLINE',playersOnline:'0'},null]) {
      globalThis.fetch=async()=>Response.json(payload);assert.equal(await fetchRealmStatus('https://realm.invalid'),null);
    }
    globalThis.fetch=async()=>{throw new Error('offline')};assert.equal(await fetchRealmStatus('https://realm.invalid'),null);
  }finally{globalThis.fetch=original;}
});

test('transmog changes visuals including robe geometry, preserving stats, enchantments and original gear', () => {
  const raw={race:5,gender:0,classId:9,skin:16,face:9,hairStyle:7,hairColor:20,facialStyle:0,showHelm:false,showCloak:true};
  const equipment=[{slot:4,entry:420990,template_entry:420990,name:'Equipped chest',display_id:64695,inventory_type:5,enchant_id:123,stats_count:1,stat_type1:7,stat_value1:856520}];
  const before=structuredClone(equipment), stats=publicEquipment(equipment,'es');
  const appearance=publicAppearance(raw,equipment);
  const transmog={slot:4,entry:420990,appearance_entry:159268,display_id:171241,inventory_type:20,name:'Robe',name_es:'Toga',Owner:7};
  const overlays=publicTransmogs([transmog],equipment,'es');
  const dressed=appearanceWithTransmogs(appearance,overlays);
  assert.equal(dressed.items[0].displayId,171241); assert.equal(dressed.items[0].inventoryType,20);
  assert.equal(dressed.items[0].itemEntry,159268); assert.equal(dressed.items[0].enchant,123);
  assert.equal(dressed.showHelm,false); assert.equal(overlays[0].name,'Toga');
  assert.equal(appearance.items[0].displayId,64695);
  assert.deepEqual(equipment,before); assert.deepEqual(publicEquipment(equipment,'es'),stats);
  assert.doesNotMatch(JSON.stringify(overlays),/Owner/);
});

test('unsupported client displays preserve the real piece and report the exact slot', () => {
  const base = {items:[{slot:0,itemEntry:122,displayId:88,inventoryType:1,enchant:5}]};
  const fallback = [];
  const result = appearanceWithTransmogs(base,[{slot:0,entry:122,appearanceEntry:15,displayId:999,inventoryType:1}], id=>id===88,fallback);
  assert.deepEqual(result,base);
  assert.deepEqual(fallback,[0]);
});

test('read-only SQL views can return unsigned identifiers and flags as decimal strings', () => {
  const equipment=[{slot:0,entry:421092}];
  const visual={slot:'0',entry:'421092',appearance_entry:'181889',display_id:'185560',inventory_type:'1',name:'Ardenweald'};
  assert.equal(publicTransmogs([visual],equipment,'es')[0].displayId,185560);
  assert.deepEqual(publicTransmogs([visual,{...visual,slot:0}],equipment,'es'),[]);
  for (const id of [true,'-1','1e2','0x8','4294967296',' 1']) {
    assert.deepEqual(publicTransmogs([{...visual,display_id:id}],equipment,'es'),[]);
  }
  const body=publicAppearance({race:3,gender:0,classId:6,skin:0,face:2,hairStyle:1,hairColor:2,facialStyle:0,showHelm:'0',showCloak:'1'},[]);
  assert.equal(body.showHelm,false);
  assert.equal(body.showCloak,true);
});

test('transmog validates equipped identity and distinguishes absent feed from no applied appearances', () => {
  const equipment=[{slot:0,entry:421092}];
  const base={slot:0,entry:421092,appearance_entry:181889,display_id:185560,inventory_type:1,name:'Ardenweald',name_es:'',name_pt:null};
  assert.equal(publicTransmogs(undefined,equipment,'es'),null);
  assert.deepEqual(publicTransmogs([],equipment,'es'),[]);
  assert.equal(publicTransmogs([base],equipment,'es')[0].name,'Ardenweald');
  for(const invalid of [{...base,entry:999},{...base,slot:19},{...base,display_id:null},{...base,display_id:0},{...base,appearance_entry:-1},{...base,inventory_type:29}])
    assert.deepEqual(publicTransmogs([invalid],equipment,'es'),[]);
  assert.deepEqual(publicTransmogs([base,{...base}],equipment,'es'),[]);
  assert.equal(publicTransmogs([{...base,display_id:692350}],equipment,'pt')[0].displayId,692350);
});

test('3D appearance preserves custom values and explicit display IDs without exposing private fields', () => {
  const raw={race:5,gender:0,classId:9,skin:16,face:9,hairStyle:7,hairColor:20,facialStyle:0,showHelm:true,showCloak:true,account:9};
  const item={slot:15,entry:421201,display_id:64342,inventory_type:13,enchant_id:0,owner_guid:99};
  const app=publicAppearance(raw,[item,{...item}, {...item,slot:99}]);
  assert.equal(app.skin,16); assert.equal(app.hairColor,20); assert.equal(app.items.length,1);
  assert.equal(app.items[0].displayId,64342); assert.equal(app.items[0].itemEntry,421201);
  assert.doesNotMatch(JSON.stringify(app),/owner_guid|account/);
  for (const bad of [null,{}, {...raw,skin:null},{...raw,skin:-1},{...raw,gender:3},{...raw,showHelm:'false'}]) assert.equal(publicAppearance(bad,[item]),null);
});

test('local snapshots are explicitly development-only and do not replace production data on failure', async () => {
  const source=await readFile(new URL('../src/lib/armory/snapshot.ts',import.meta.url),'utf8');
  assert.match(source,/process.env.NODE_ENV !== "development"/);
  assert.match(source,/process.env.ARMORY_LOCAL_SNAPSHOT !== "true"/);
  assert.match(source,/snapshot: \{ exportedAt:/);
  const assets=await readFile(new URL('../src/app/api/armory/assets/[...path]/route.ts',import.meta.url),'utf8');
  assert.match(assets,/if \(isDev && process.env.ARMORY_LOCAL_CLIENT === "true"\)/);
  assert.match(assets,/127\.0\.0\.1:4192/);
  assert.doesNotMatch(assets,/localhost:3306|rejectUnauthorized: false/);
});

test('pasted names, direct links and profile returns share the same directory filter', () => {
  assert.equal(directoryQuery('', '1'), '');
  assert.equal(directoryQuery('', '2'), '?page=2');
  for (const [input, name] of [[' Druidmasters ', 'Druidmasters'], ['\u00a0A\u0301ngela ', 'Ángela'], ['Shàdøw', 'Shàdøw']]) {
    assert.equal(normalizeArmoryName(input), name);
    for (const page of ['1','2']) {
      const filter = directoryQuery(normalizeArmoryName(input), page);
      assert.deepEqual(parseSearch(new URLSearchParams(filter)), { search:name, page:Number(page), language:'es' });
    }
  }
});

test('bounded Unicode name prefixes; SQL fragments, wildcards and duplicate parameters rejected', () => {
  assert.deepEqual(parseSearch(new URLSearchParams()), { search: '', page: 1, language: 'es' });
  assert.equal(parseSearch(new URLSearchParams({search:'Éowyn',page:'2',lang:'pt'})).search,'Éowyn');
  assert.deepEqual(parseSearch(new URLSearchParams('search=Éowyn&lang=fr')), {search:'Éowyn',page:1,language:'en'});
  for (const search of ['a','abcdefghijklmnop','%','a%','ab_','ab OR 1=1',"a';--",'ab cd','12'])
    assert.throws(() => parseSearch(new URLSearchParams({search})), e => e.status===400);
  for (const query of ['page=0','page=-1','page=10000','page=NaN','page=2.5','page=01','search=ab&search=cd','lang=xx','sort=account','page=1&page=2'])
    assert.throws(() => parseSearch(new URLSearchParams(query)), e => e.status===400);
});

test('character IDs must be positive uint32 integers', () => {
  assert.equal(parseGuid('4294967295'),4294967295);
  for (const id of ['0','-1','1 OR 1=1','1.5','4294967296','001','1e2']) assert.throws(() => parseGuid(id));
});

test('character response is a public whitelist, not a row dump', () => {
  const character=publicCharacter({source:'new',guid:4,name:'Example',class_id:1,race:2,level:255,guild_name:'Example guild',account:900,email:'private',last_ip:'private',session_key:'private',money:42,offnote:'private'});
  assert.deepEqual(Object.keys(character).sort(),['source','id','name','race','classId','level','guild'].sort());
  assert.equal(character.name,'Example');
  assert.doesNotMatch(JSON.stringify(character),/private|account|offnote|session/);
});

test('missing character stats stay unavailable; zero and percentages are preserved', () => {
  assert.equal(publicStats(),null);
  const stats=publicStats({strength:0,critPct:32.75,maxhealth:'123456789',agility:null,spirit:NaN,account:9});
  assert.equal(stats.strength,0); assert.equal(stats.critPct,32.75); assert.equal(stats.maxhealth,123456789);
  assert.equal(stats.agility,null); assert.equal(stats.spirit,null); assert.ok(!('account' in stats));
});

test('only equipped slots are public, custom item fields and locale fallback are preserved', () => {
  const base={slot:0,entry:900001,template_entry:900001,name:'Custom helmet',name_es:'Yelmo custom',name_pt:'',quality:4,item_level:500,stats_count:2,stat_type1:4,stat_value1:140000,stat_type2:7,stat_value2:0,owner_guid:99,text:'private'};
  const output=publicEquipment([base,{...base},{...base,slot:19},{...base,slot:-1},{...base,slot:2.5}], 'es');
  assert.equal(output.length,1); assert.equal(output[0].name,'Yelmo custom');
  assert.deepEqual(output[0].stats,[{type:4,value:140000}]);
  assert.equal(publicEquipment([base],'pt')[0].name,'Custom helmet');
  assert.equal(publicEquipment([{...base,template_entry:null}],'en')[0].name,null);
  assert.doesNotMatch(JSON.stringify(output),/private|owner_guid/);
});

test('unexpected database errors never reveal credentials or SQL', async () => {
  const response=armoryFailure(new Error('SELECT secret; password=secret; 192.0.2.1'));
  assert.equal(response.status,503); assert.equal(response.headers.get('cache-control'),'no-store');
  assert.deepEqual(await response.json(),{code:'unavailable'});
});

test('all supported languages cover the same UI and all equipment slots', () => {
  for(const copy of Object.values(armoryCopy)) {
    assert.deepEqual(Object.keys(copy).sort(),Object.keys(armoryCopy.es).sort());
    assert.equal(copy.slots.length,19);
    assert.deepEqual(Object.keys(copy.statLabels).sort(),Object.keys(armoryCopy.es.statLabels).sort());
    assert.ok(Object.values(copy).every(value => typeof value!=='string' || value.trim()));
  }
});

test('public views exclude deleted characters and private inventory; DB credentials only grant SELECT', async () => {
  const views=await readFile(new URL('../ops/armory/02-Vistas-Publicas.sql',import.meta.url),'utf8');
  assert.match(views,/deleteDate IS NULL OR c.deleteDate = 0/);
  assert.match(views,/i\.bag = 0 AND i\.slot BETWEEN 0 AND 18/);
  const grants=await readFile(new URL('../ops/armory/03-Usuario-Solo-Lectura.sql',import.meta.url),'utf8');
  assert.equal((grants.match(/^GRANT SELECT ON blackout_armory\./gm)||[]).length,4);
  assert.doesNotMatch(grants,/GRANT ALL|GRANT .*acore_auth|GRANT INSERT|GRANT UPDATE/);
  assert.match(grants,/REQUIRE SSL/);
  const combined=await readFile(new URL('../ops/armory/06-Ambas-Bases-Juntas.sql',import.meta.url),'utf8');
  assert.match(combined,/UNION ALL/);
  assert.match(combined,/c\.source='original' AND c\.guid=i\.guid/);
  assert.match(combined,/c\.source='new' AND c\.guid=i\.guid/);
  assert.match(combined,/FROM acore_auth\.account/);
});

test('same numeric GUID from different databases remains a distinct character', () => {
 const row={guid:9,name:'Example',class_id:10,race:2,level:255};
 const a=publicCharacter({...row,source:'original'}), b=publicCharacter({...row,source:'new'});
 assert.notEqual(a.source+':'+a.id,b.source+':'+b.id);
 assert.equal(parseSource('new'),'new');
 for (const source of ['acore_auth','other',"new OR 1=1",'']) assert.throws(()=>parseSource(source));
 assert.equal(armoryCopy.es.classes[10],'Monje');
 assert.equal(armoryCopy.pt.classes[13],'Conjurante');
});

const flush = () => new Promise(resolve => setImmediate(resolve));
function pollEnvironment() {
  return { visibility: Object.assign(new EventTarget(),{visibilityState:'visible'}), network: new EventTarget() };
}
test('auto refresh checks each minute, pauses when hidden and refreshes on return', async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const environment=pollEnvironment(), received=[]; let calls=0;
  const stop=startArmoryPolling(async()=>++calls, value=>received.push(value), environment);
  await flush(); assert.equal(calls,1);
  t.mock.timers.tick(ARMORY_REFRESH_MS); await flush(); assert.equal(calls,2);
  environment.visibility.visibilityState='hidden'; environment.visibility.dispatchEvent(new Event('visibilitychange'));
  t.mock.timers.tick(5*ARMORY_REFRESH_MS); await flush(); assert.equal(calls,2);
  environment.visibility.visibilityState='visible'; environment.visibility.dispatchEvent(new Event('visibilitychange'));
  await flush(); assert.equal(calls,3); assert.equal(received.at(-1).data,3);
  stop(); t.mock.timers.tick(5*ARMORY_REFRESH_MS); await flush(); assert.equal(calls,3);
});
test('refresh never overlaps requests and ignores responses after leaving the page', async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const environment=pollEnvironment(), received=[]; let calls=0, signal, resolve;
  const stop=startArmoryPolling(s=>{calls++;signal=s;return new Promise(r=>{resolve=r;});},value=>received.push(value),environment);
  environment.network.dispatchEvent(new Event('online'));
  environment.visibility.dispatchEvent(new Event('visibilitychange'));
  assert.equal(calls,1);
  stop(); assert.equal(signal.aborted,true);
  resolve('outdated result'); await flush(); assert.deepEqual(received,[]);
});
test('temporary failures back off; permanent missing characters do not repeatedly query', async t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const environment=pollEnvironment(), received=[]; let calls=0;
  const stop=startArmoryPolling(async()=>{calls++;if(calls===1)throw new Error('network error');if(calls===2)return 'fresh';throw new Error('not_found');},value=>received.push(value),environment);
  await flush(); assert.equal(received.at(-1).code,'unavailable');
  t.mock.timers.tick(ARMORY_REFRESH_MS); await flush(); assert.equal(calls,1);
  t.mock.timers.tick(ARMORY_REFRESH_MS); await flush(); assert.equal(calls,2);
  t.mock.timers.tick(ARMORY_REFRESH_MS); await flush(); assert.equal(received.at(-1).code,'not_found');
  t.mock.timers.tick(10*ARMORY_REFRESH_MS); await flush(); assert.equal(calls,3);
  stop();
});
