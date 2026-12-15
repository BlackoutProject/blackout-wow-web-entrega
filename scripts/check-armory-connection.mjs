import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rootCertificates } from 'node:tls';
import { mysqlTransport } from '../src/lib/mysql-transport.ts';
import { readLiveProfile } from '../src/lib/armory/live-profile.ts';
import { equipmentTotals } from '../src/lib/armory/protocol.ts';
import { freshRead } from '../src/lib/fresh-read.ts';
import { shareReads } from '../src/lib/armory/database.ts';
import { readLiveDonorCatalog } from '../src/lib/donor/service.ts';
import { createHash } from 'node:crypto';
import { matchRoster } from '../src/lib/donor/account-roster.ts';

test('only the session account gets its current character when the character service returns an empty list',()=>{
  const rows = [{source:'new',guid:7,name:'Ángel',level:255},{source:'old',guid:7,name:'Ángel',level:80}];
  const codes = new Set([createHash('sha256').update('blackout-room-v1:test:34:7:C3816E67656C').digest('hex')]);
  const roster = (account) => matchRoster(rows,'test',account,new Map(),codes);
  assert.deepEqual(roster('34'),[{id:7,name:'Ángel',level:255}]);
  assert.deepEqual(roster('35'),[]);
  assert.throws(()=>roster(''));
  rows[0].name='Angel';
  assert.deepEqual(roster('34'),[]);
});

test('without the full view, refresh equipped stats and retain unworn Donor variants',async()=>{
  const db={async query({sql},args) {
    if(sql.includes('information_schema.TABLES')) return [[]];
    assert.ok(sql.includes('entry IN (?)') && sql.includes('MAX_EXECUTION_TIME'));
    assert.ok(args[0].includes(420972));
    const gear={entry:420972,template_entry:420972,name:'Blackout-WoW Donor Helm',stats_count:1,
      ...Object.fromEntries(Array.from({length:10},(_,i)=>[[`stat_type${i+1}`,7],[`stat_value${i+1}`,999]]).flat())};
    return [[gear,{...gear,entry:1,template_entry:1},{...gear,name:'non-catalog'},{...gear,template_entry:null}]];
  }};
  const result=await readLiveDonorCatalog(db);
  const helms=result.items.filter(i=>i.inventoryType===1 && i.allowableClass===2);
  assert.deepEqual(helms.map(i=>i.entry),[420972,421020]);
  assert.equal(helms[0].displayId,64692);
  assert.equal(helms[0].stats[0].value,999);
  assert.match(helms[1].name,/Lightbringer/);
  assert.ok(!result.items.some(i=>i.entry===1 || i.name==='non-catalog'));
  const unworn=await readLiveDonorCatalog({async query(){return [[]];}});
  assert.equal(unworn.items.length,result.items.length);
  assert.ok(unworn.items.every(i=>i.inventoryType>0));
  await assert.rejects(readLiveDonorCatalog({async query(){throw Error('offline');}}), /offline/);
});

test('one connection per overlapping batch, released after errors and before suspension', async () => {
  let opened=0, closed=0;
  const read=shareReads(async()=>{
    if (++opened===1) throw Error('busy');
    return { async end(){ ++closed; } };
  });
  await assert.rejects(read(async()=>1), /busy/);
  const batch=await Promise.all(Array.from({length:20},()=>read(async db=>db)));
  assert.equal(new Set(batch).size,1);
  assert.deepEqual([opened,closed],[2,1]);
  await assert.rejects(read(async()=>{throw Error('failed query');}), /failed query/);
  assert.deepEqual([opened,closed],[3,2]);
});

test('concurrent reads share a request, expired data and failures are never reused', async t=>{
  let now=1000, reads=0;
  t.mock.method(Date,'now',()=>now);
  const load=freshRead(async lang=>{
    ++reads;
    if (reads===4) throw Error('temporary error');
    return [lang,reads];
  },15000,2);
  assert.deepEqual(await Promise.all([load('es'),load('es')]),[['es',1],['es',1]]);
  assert.deepEqual(await load('en'),['en',2]);
  now+=15000;
  assert.deepEqual(await load('es'),['es',3]);
  now+=300000;
  await assert.rejects(load('es'), /temporary error/);
  assert.deepEqual(await load('es'),['es',5]);
  assert.deepEqual(await load('pt'),['pt',6]);
  assert.deepEqual(await load('en'),['en',7]);
});

test('default TLS checks DNS and the certificate chain, custom profile refuses unrelated servers and roots', () => {
  const normal = mysqlTransport('db.example', 3306, 'a\\nb', '');
  assert.equal(normal.host, 'db.example');
  assert.deepEqual(normal.ssl, {ca: 'a\nb', rejectUnauthorized: true, verifyIdentity: true});
  for (const [host,port,ca,profile] of [
    ['db.example',3306,rootCertificates[0],'blackout-2026'],
    ['api.blackout-wow.com',3307,rootCertificates[0],'blackout-2026'],
    ['api.blackout-wow.com',3306,undefined,'blackout-2026'],
    ['api.blackout-wow.com',3306,rootCertificates[0],'blackout-2026'],
    ['api.blackout-wow.com',3306,rootCertificates[0],'unknown'],
  ]) assert.throws(() => mysqlTransport(host,port,ca,profile), /invalid_mysql/);
});

function database(feeds, equipmentError = false) {
  return {async query({sql},args) {
    if (sql.includes('information_schema.TABLES')) return [feeds.map(feed=>({feed}))];
    assert.deepEqual(args,['new',3]);
    if (sql.includes('FROM characters_public')) return [[{source:'new',guid:3,name:'Hero',race:1,class_id:2}]];
    if (sql.includes('FROM equipment_public')) {
      if (equipmentError) throw Error('equipment unavailable');
      const visuals = feeds.includes('equipment_visuals_public');
      assert.equal(sql.includes('JOIN equipment_visuals_public'),visuals);
      return [[{slot:0, entry:42, template_entry:42, name:'Helm',name_es:'Yelmo',
        armor:200,stats_count:1,stat_type1:7,stat_value1:125,
        ...(visuals ? {display_id:33,inventory_type:1,enchant_id:0} : {})}]];
    }
    if (feeds.includes('stats_public') && sql.includes('FROM stats_public')) return [[]];
    if (feeds.includes('appearance_public') && sql.includes('FROM appearance_public')) return [[{
      race:1,gender:0,classId:2,skin:0,face:0,hairStyle:1,hairColor:2,facialStyle:3,showHelm:true,showCloak:true}]];
    if (feeds.includes('transmogs_public') && sql.includes('FROM transmogs_public')) return [[]];
    assert.fail('Unexpected access to optional view');
  }};
}

test('incomplete installations still serve real items and never fabricate appearances or stats',async()=>{
  for (const feeds of [[],['stats_public'],['appearance_public']]) {
    const profile = await readLiveProfile('new',3,'es',database(feeds));
    assert.equal(profile.equipment[0].name,'Yelmo');
    assert.equal(profile.equipment[0].displayId,null);
    assert.equal(profile.appearance,null);
    assert.equal(profile.transmogs,null);
    assert.equal(profile.stats,null);
    assert.deepEqual(equipmentTotals([...profile.equipment,{armor:null,stats:[{type:7,value:-5}]}]),
      {armor:200,stats:[[7,120]]});
  }
});

test('optional feeds remain available and mandatory failures are never reported as empty equipment',async()=>{
  const db = database(['stats_public','appearance_public','equipment_visuals_public','transmogs_public']);
  const profile = await readLiveProfile('new',3,'en',db);
  assert.equal(profile.equipment[0].name,'Helm');
  assert.equal(profile.appearance.items[0].displayId,33);
  assert.deepEqual(profile.transmogs,[]);
  assert.equal(await readLiveProfile('original',3,'es',db),null);
  await assert.rejects(readLiveProfile('new',3,'es',database([],true)), /equipment unavailable/);
});
