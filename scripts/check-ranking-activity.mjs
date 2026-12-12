import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {readMonthlyRanking} from '../src/lib/rankings/service.ts';

const now = new Date('2026-12-12T19:00:00Z');
const archive = JSON.parse(await readFile('src/data/rankings/2026-12-new.json','utf8'));
const roster = Object.entries(archive.names).map(([guid,name])=>({guid,name,class_id:1}));
function fixture({players=roster,module=false,samples=false}={}) {
  return {async execute(sql,params) {
    assert.match(sql,/^SELECT /);
    if(sql.includes('ranking_status_public')) return [module?[{started_at:'2026-12-12T18:45:00Z',last_seen_at:'2026-12-12T18:59:00Z'}]:[]];
    if(sql.includes('information_schema.TABLES')) return [samples?[{exists:1}]:[]];
    if(sql.includes('MIN(month_start)')) return [[{first_month:'2026-12',since:'2026-12-12T18:30:00Z',latest:'2026-12-12T18:55:00Z'}]];
    if(sql.includes('guid IN (')) return [players.filter(row=>params.includes(Number(row.guid)))];
    assert.match(sql,module?/ranking_activity_public/:/ranking_samples_public/);
    assert.deepEqual(params,['2026-12-01']);
    assert.match(sql,/DESC,c.guid ASC LIMIT 10/);
    return [[{guid:123,name:'Test',class_id:1,score:'789'}]];
  }};
}
test('only the captured month has a partial result and it is never combined with live scores',async()=>{
  for (const [category,length,first] of [['playtime',10,'211079000'],['creatures',10,'9466'],['pvp',7,'2']]){
    const result=await readMonthlyRanking(category,'2026-12',fixture(),now);
    assert.equal(result.coverage,'new_characters');
    assert.equal(result.lastRecordedAt,archive.recordedAt);
    assert.equal(result.state,'partial');
    assert.equal(result.entries.length,length);
    assert.equal(result.entries[0].score,first);
    assert.equal(new Set(result.entries.map(row=>row.guid)).size,length);
    assert.ok(result.entries.every((e,i,a)=>i===0||BigInt(e.score)<=BigInt(a[i-1].score)));
    for (const month of ['2026-11','2027-01']) assert.equal((await readMonthlyRanking(category,month,fixture(),new Date('2027-01-03T00:00Z'))).entries.length,0);
  }
});
test('a deleted, reassigned or renamed character cannot inherit an archived score',async()=>{
  const db=fixture({players:[{guid:'659',name:'Other'}, {guid:'671',name:'Blixer'}]});
  const result=await readMonthlyRanking('playtime','2026-12',db,now);
  assert.deepEqual(result.entries.map(e=>e.guid),['671']);
  assert.equal((await readMonthlyRanking('playtime','2026-12',fixture({players:[]}),now)).state,'tracking_pending');
});
test('active monthly counters and the game module take precedence over the snapshot without doubling it',async()=>{
  for (const module of [true,false]){
    const result=await readMonthlyRanking('creatures','2026-12',fixture({samples:true,module}),now);
    assert.equal(result.coverage,module?'tracked_activity':'counter_samples');
    assert.equal(result.state,'ready');
    assert.deepEqual(result.entries.map(e=>e.score),['789']);
  }
});
test('a database failure is not turned into a successful snapshot',async()=>{
  await assert.rejects(readMonthlyRanking('pvp','2026-12',{async execute(){throw Error('offline')}},now),/offline/);
});
