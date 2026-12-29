import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {readMonthlyRanking} from '../src/lib/rankings/service.ts';
import {validNewCharacterScores} from '../src/lib/rankings/archive.ts';
import {readBossHistory,readWorldBosses,worldBossEntries} from '../src/lib/rankings/world-bosses.ts';
import {worldBossName} from '../src/lib/rankings/boss-catalog.ts';
import {readLifetime,readLifetimePlaytime} from '../src/lib/rankings/lifetime.ts';
import {createHash} from 'node:crypto';
import {rankingEligibility,readEligibility} from '../src/lib/rankings/eligibility.ts';
import {rankingPrize} from '../src/lib/rankings/protocol.ts';
import {confirmedCounts, verifiedKills} from '../src/lib/rankings/verified-kills.ts';
import {extraSeconds} from '../src/lib/rankings/account-hours.ts';
test('only post-snapshot playtime increases count and a reset cannot turn into a gain',()=>{
  assert.equal(extraSeconds(402935000,402575),360);
  assert.equal(extraSeconds(767206000,767206),0);
  assert.equal(extraSeconds(1000,767206),0);
  assert.throws(()=>extraSeconds(12345,0),/invalid_data/);
});

const archive = JSON.parse(await readFile('src/data/rankings/2026-12-new.json','utf8'));
const now = new Date(archive.recordedAt);
const codeFor = tag => createHash('sha256').update('blackout-omit-v1:fixture:'+tag).digest('hex').slice(0,24);

test('December reports the true start and latest reading for each score, independently of the provisional flag',async()=>{
  const ref = JSON.parse(await readFile('src/data/rankings/2026-12-reference.json','utf8'));
  const pick = fn => Object.entries(ref.observations).find(([,scores])=>fn(scores));
  const [veteran,initial] = pick(([,opening])=>opening>0);
  const [fresh,stale] = pick(([,opening,,last])=>opening===0 && last>0);
  const rows = [1,2].map(guid=>({guid,name:'Player'+guid,class_id:1}));
  const db = {async execute(sql){
    if(sql.includes('information_schema.TABLES')) return [[{available:1}]];
    if(sql.includes('FROM ranking_records_public')) return [[{...rows[0],score:initial[1]+23}]];
    if(sql.includes('FROM characters_public')) return [rows];
    throw Error('Unexpected query');
  }};
  const asOf = new Date('2026-12-16T20:06:06Z');
  const board = await verifiedKills('pvp','2026-12',db,asOf,{
    player:()=>true,counterKey:id=>id===1?veteran:fresh,
  });
  const byId = id=>board.entries.find(e=>e.guid===String(id));
  assert.equal(byId(1).score,'23');
  assert.equal(byId(1).countedFrom,ref.trackingSince);
  assert.equal(byId(1).recordedAt,asOf.toISOString());
  assert.equal(byId(2).score,String(stale[3]));
  assert.equal(byId(2).countedFrom,'2026-12-01T00:00:00.000Z');
  assert.equal(byId(2).recordedAt,ref.recordedAt);
  assert.ok(board.entries.every(e=>e.minimum));
  assert.equal(board.state,'partial');
  assert.equal(rankingPrize(board,new Date('2027-01-02T00:00:00Z')).status,'unconfirmed');
});

test('December uses one delta per character, ignores January, future, unknown and reset counters',()=>{
  const asOf=new Date('2026-12-15T12:00Z');
  const data=(guid,score,at=+asOf/1000)=>({guid,name:'Player'+guid,class_id:1,score,at});
  const readings=[data(1,20),data(1,10,+asOf/1000-1),data(2,7),data(3,3),data(4,900),
    data(1,500,+asOf/1000+60),data(2,1000,Date.parse('2027-01-01T00:00Z')/1000),
    data(5,500,Date.parse('2026-11-30T23:59:59Z')/1000)];
  const lookup=(id)=>id===4?undefined:id===2?[0,0]:[18,12];
  const counts=(metric,at)=>confirmedCounts(metric,'2026-12',at,readings,lookup)
    .map(r=>[r.guid,r.score,r.minimum]);
  assert.deepEqual(counts('pvp',asOf),[['1','8',true],['2','7',false]]);
  assert.deepEqual(counts('creatures',asOf),[['2','7',false],['1','2',true]]);
  assert.deepEqual(counts('pvp',new Date('2027-01-02T00:00Z')),[['1','488',true],['2','7',false]]);
});
test('lifetime votes group accounts before the limit and stay outside monthly prizes',async()=>{
  const db={async execute(sql,params){
    const setup=rosterQuery(sql,['portal:201']);if(setup)return setup;
    assert.match(sql,/GROUP BY v.account_sort.*ORDER BY SUM\(v.score\) DESC,v.account_sort ASC LIMIT 10/);
    assert.match(sql,/v\.guid>0 AND TRIM\(v\.name\)<>''.*\s+GROUP BY/);
    assert.deepEqual(params,['2026-12-01',codeFor('portal:201')]);
    return [[{name:'Main',guid:100,score:42,class_id:1,account_sort:33}]];
  }};
  const result=await readLifetime('votes',db,now);
  assert.equal(result.entries[0].score,'42');
  assert.equal(result.groupBy,'account');
  assert.equal(rankingPrize(result,now),null);
  assert.ok(!JSON.stringify(result).includes('account_sort'));
});

const roster = Object.entries(archive.names).map(([guid,name])=>({guid,name,class_id:1}));
test('birth and capture dates must prove every lifetime score belongs to the requested UTC month',()=>{
  const start = Date.parse('2026-12-01T00:00:00Z') / 1000;
  for (const metric of ['playtime','creatures','pvp']) {
    const [guid] = archive[metric][0];
    const valid = (change={},at=now)=>validNewCharacterScores({...archive,...change},metric,'2026-12',at);
    assert.ok(valid());
    assert.ok(valid({born:{...archive.born,[guid]:start}}));
    for (const born of [undefined, start-1, now.getTime()/1000+1]) {
      assert.equal(valid({born:{...archive.born,[guid]:born}}),false);
    }
    for (const recordedAt of ['bad','2026-11-30T23:59:59Z','2027-01-01T00:00:00Z','2026-12-01T01:00:00+02:00']) {
      assert.equal(valid({recordedAt},new Date('2027-01-02T00:00:00Z')),false);
    }
    assert.equal(valid({},new Date(now.getTime()-1)),false);
    assert.equal(valid({[metric]:[[guid,10],[guid,9]]}),false);
    assert.equal(valid({[metric]:[[guid,-1]]}),false);
    if(metric==='playtime') assert.equal(valid({born:{...archive.born,[guid]:now.getTime()/1000-1}}),false);
  }
});
test('the encounter cutoff includes the current second and stops at the December boundary',async()=>{
  for(const [when,until] of [
    ['2026-12-01T00:00:00.001Z','2026-11-30 16:00:01'],
    ['2026-12-12T21:23:26Z','2026-12-12 13:23:27'],
    ['2027-01-15T00:00:00Z','2026-12-31 16:00:00'],
  ]){
    const db = {async execute(sql,params){
      if(sql.includes('first_month'))return [[{first_month:'2026-11',installed:0}]];
      assert.deepEqual(params.slice(0,2),['2026-11-30 16:00:00',until]);
      return [[]];
    }};
    await readWorldBosses('2026-12',db,new Date(when));
  }
});
test('only kill data is returned for world bosses in all months', async()=>{
  const db = (kills=[])=>({async execute(sql) {
    if(sql.includes('first_month')) return [[{first_month:'2026-11',installed:0}]];
    assert.match(sql,/ranking_encounters_public/);
    return [kills];
  }});
  const after=new Date('2026-12-12T21:15:00Z');
  const summary=await readWorldBosses('2026-12',db(),after);
  assert.equal(summary.state,'tracking_pending');
  assert.deepEqual(summary.entries,[]);
  assert.equal('questActivity' in summary,false);
  assert.equal((await readWorldBosses('2026-11',db(),after)).questActivity,undefined);
  assert.equal((await readWorldBosses('2026-12',db(),new Date('2026-12-11T00:00:00Z'))).questActivity,undefined);
  const player={guid:10,name:'Example',class_id:1,score:'2',by_boss:{50800:'1',2000113:'1'}};
  const recorded=await readWorldBosses('2026-12',db([player]),after);
  assert.equal(recorded.questActivity,undefined);
  assert.equal(recorded.entries[0].score,'2');
  assert.deepEqual(recorded.entries[0].bossKills,[{entry:50800,kills:'1'},{entry:2000113,kills:'1'}]);
  await assert.rejects(readWorldBosses('2026-12',db([{...player,by_boss:{50808:'2'}}]),after),/invalid_data/);
  await assert.rejects(readWorldBosses('2026-12',db([{...player,score:'3'}]),after),/invalid_data/);
});
test('dated boss kills survive missing tracking metadata without awarding a prize or double counting',async()=>{
  const db={async execute(sql,params){
    if(sql.includes('information_schema.TABLES')) return [[{first_month:'2026-11',since:null,latest:null,installed:1}]];
    assert.match(sql,/FROM ranking_world_boss_public/);
    assert.deepEqual(params,['2026-12-01',...worldBossEntries]);
    return [[{guid:10,name:'Example',class_id:1,score:'1',by_boss:{2000113:'1'}}]];
  }};
  const result=await readWorldBosses('2026-12',db,new Date('2027-01-02T00:00:00Z'));
  assert.equal(result.state,'partial');
  assert.equal(result.entries[0].score,'1');
  assert.equal(result.trackingSince,null);
});
test('a separate WB heartbeat is authoritative and an empty collector never masks credited encounters',async()=>{
  const event={guid:9,name:'Player',class_id:1,score:'1',by_boss:{50800:'1'}};
  for(const mode of ['encounter','new','missing','partial']) {
    let encounters=0;
    const db={async execute(sql,params){
      if(sql.includes('information_schema.TABLES')) return [[{first_month:'2026-11',since:'2026-11-01T00:00:00Z',latest:'2027-01-01T00:00:00Z',installed:1,dedicated:1}]];
      if(sql.includes('FROM ranking_world_boss_status_public')) return [mode==='missing'?[]:[{since:'2026-12-13T10:00:00Z',latest:'2027-01-01T00:00:00Z'}]];
      if(sql.includes('FROM ranking_world_boss_public')) {
        assert.deepEqual(params,['2026-12-01',...worldBossEntries]);
        return [mode==='new'||mode==='missing'?[event]:[]];
      }
      assert.match(sql,/FROM ranking_encounters_public/);
      encounters++;
      return [mode==='partial'?[]:[event]];
    }};
    const date=new Date('2027-01-03T00:00:00Z');
    const result=await readWorldBosses('2026-12',db,date);
    assert.equal(result.coverage,mode==='encounter'?'recorded_encounters':'tracked_activity');
    assert.equal(result.entries.length,mode==='partial'?0:1);
    assert.equal(result.state,'partial');
    assert.equal(rankingPrize(result,date).status,'unconfirmed');
    assert.equal(encounters,mode==='new'||mode==='missing'?0:1);
  }
});
test('all 46 bosses have real labels in the catalog and player breakdowns',()=>{
  const names = worldBossEntries.map(worldBossName);
  assert.equal(new Set(names).size,46);
  for (const name of names) {
    assert.equal(typeof name,'string');
    assert.match(name,/^[A-Za-z]/);
    assert.doesNotMatch(name,/#\d/);
  }
  assert.deepEqual([50800,50803,50805,50806].map(worldBossName),
    ['Vegito','Vegito Super Saiyan Blue','Son Goku','Vegito Super Saiyan Red']);
  assert.deepEqual(names.slice(-10),[
    'Astral Ruinbringer','Voidborn Colossus','Eclipse Devastator','Celestial Doomlord',
    'Oblivion Worldbreaker','Netherstorm Tyrant','Starforged Annihilator',
    'Cosmic Apocalypse','Astral Extinction Lord','Omega Eclipse Prime'
  ]);
});
test('the game and both web sources agree on the exact 46 Blackout world bosses',async()=>{
  const range=(from,to)=>Array.from({length:to-from+1},(_,i)=>from+i);
  const expected=[...range(50800,50807),50821,50969,2000000,...range(2000003,2000027),...range(2000104,2000113)];
  assert.equal(expected.length,46);
  assert.deepEqual(worldBossEntries,expected);
  const core=await readFile('ops/rankings/mod-blackout-rankings/src/BlackoutRankings.cpp','utf8');
  const entries=core.match(/WorldBossEntries\[\] = \{([^}]*)\}/)[1].match(/\d+/g).map(Number);
  assert.deepEqual(entries,expected);
  assert.doesNotMatch(core,/IsDungeonBoss|isWorldBoss/);
  const solo=await readFile('ops/rankings/eventos-wb/mod-blackout-world-bosses/src/BlackoutWorldBosses.cpp','utf8');
  const schema=await readFile('ops/rankings/eventos-wb/01-Registro-de-eventos.sql','utf8');
  assert.deepEqual(solo.match(/BossEntries\[\] = \{([^}]*)\}/)[1].match(/\d+/g).map(Number),expected);
  assert.deepEqual(schema.match(/CHECK \(npc_entry IN \(([^)]+)\)/)[1].match(/\d+/g).map(Number),expected);
  assert.match(solo,/OnPlayerRewardKillRewarder\(/);
  assert.doesNotMatch(solo,/OnPlayerCreatureKill|OnPlayerQuest|IsDungeonBoss|isWorldBoss/);
  assert.doesNotMatch(schema,/GRANT (?!SELECT)|CREATE OR REPLACE|DROP TABLE/i);
  for(const installed of [0,1]){
    const result=await readWorldBosses('2026-12',{async execute(sql,params){
      if(sql.includes('information_schema.TABLES')) return [[{first_month:'2026-11',since:'2026-12-10T00:00:00Z',latest:'2026-12-12T18:59:00Z',installed}]];
      if(sql.includes('FROM ranking_world_boss_public')) {
        assert.equal(installed,1);
        assert.match(sql,/w.npc_entry IN \(/);
        assert.deepEqual(params,['2026-12-01',...expected]);
      } else {
        assert.match(sql,/e.creditEntry IN \(/);
        assert.deepEqual(params,['2026-11-30 16:00:00','2026-12-31 16:00:00',...expected]);
      }
      return [[]];
    }},new Date('2026-12-31T23:59:59Z'));
    assert.deepEqual(result.months,['2026-12','2026-11']);
    assert.equal(result.state,installed?'partial':'tracking_pending');
    assert.equal(result.bossFeedAvailable,Boolean(installed));
    assert.deepEqual(result.entries,[]);
  }
});
function rosterQuery(sql,hidden=[]) {
  if(sql.includes('@@server_uuid AS server_id')) return [[{server_id:'fixture',live:1}]];
  if(sql==='CALL blackout_armory.read_ranking_exclusions()') return [[['check',...hidden].map(tag=>({code:codeFor(tag)})),{}]];
}
test('missing or foreign exclusions cannot yield an unfiltered board',async()=>{
  assert.throws(()=>rankingEligibility('other',[codeFor('check')]),/not_ready/);
  assert.throws(()=>rankingEligibility('fixture',[]),/not_ready/);
  assert.equal(await readEligibility({execute:async()=>[[{server_id:'foreign',live:0}]]}),null);
  const missing={execute:async(sql,params)=>sql.includes('@@server_uuid AS server_id')
    ? [[{server_id:'fixture',live:0}]] : fixture({module:true}).execute(sql,params)};
  await assert.rejects(readMonthlyRanking('votes',archive.month,missing,now),/not_ready/);
  await assert.rejects(readMonthlyRanking('pvp',archive.month,missing,now),/not_ready/);
});
test('a change in permissions excludes all affected characters from earlier records',async()=>{
  const past=JSON.parse(await readFile('src/data/rankings/pvp-total.json','utf8'));
  const hidden=[...past.leaders.slice(0,2).map(p=>p.guid),archive.pvp[0][0]].map(g=>'player:'+g);
  const db={async execute(sql,params) {
    return rosterQuery(sql,hidden) ?? fixture({players:[...roster,...past.leaders]}).execute(sql,params);
  }};
  const history=await readLifetime('pvp',db,new Date(past.recordedAt));
  assert.equal(history.entries.length,8);
  assert.equal(history.entries[0].name,past.leaders[2].name);
  const month=await readMonthlyRanking('pvp',archive.month,db,now);
  assert.equal(month.entries[0].guid,String(archive.pvp[1][0]));
  assert.equal(month.entries[0].rank,1);
});
test('SQL votes exclude staff portal identifiers before the period and top ten are calculated',async()=>{
  let filters=0;
  const db={async execute(sql,params) {
    const setup=rosterQuery(sql,['portal:201']);
    if(setup)return setup;
    assert.match(sql,/:portal:',v\.account_sort/);
    assert.match(sql,/v\.guid>0 AND TRIM\(v\.name\)<>''/);
    assert.equal(params.at(-1),codeFor('portal:201'));
    filters++;
    if(sql.includes('MIN(month_start)'))return [[{first_month:null}]];
    assert.match(sql,/NOT IN \(\?\)\s+ORDER BY .* LIMIT 10/);
    return [[]];
  }};
  assert.deepEqual((await readMonthlyRanking('votes',archive.month,db,now)).entries,[]);
  assert.equal(filters,2);
});
function fixture({players=roster,module=false,samples=false}={}) {
  return {async execute(sql,params) {
    const setup=rosterQuery(sql); if(setup) return setup;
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
  for (const [category,length] of [['creatures',10],['pvp',7]]){
    const result=await readMonthlyRanking(category,'2026-12',fixture(),now);
    assert.equal(result.coverage,'new_characters');
    assert.equal('born' in result,false);
    assert.ok(result.entries.every(e=>!('born' in e)));
    assert.equal(result.lastRecordedAt,archive.recordedAt);
    assert.equal(result.state,'partial');
    assert.equal(result.entries.length,length);
    assert.deepEqual(result.entries.map(e=>[Number(e.guid),e.score]), archive[category].map(([id,value])=>
      [id,String(value)]));
    assert.equal(new Set(result.entries.map(row=>row.guid)).size,length);
    assert.ok(result.entries.every((e,i,a)=>i===0||BigInt(e.score)<=BigInt(a[i-1].score)));
    for (const month of ['2026-11','2027-01']) assert.equal((await readMonthlyRanking(category,month,fixture(),new Date('2027-01-03T00:00Z'))).entries.length,0);
  }
});
const hours = JSON.parse(await readFile('src/data/rankings/2026-12-playtime.json','utf8'));
const hoursNow = new Date(hours.recordedAt);
test('December counts veteran increments and new characters by account and cannot award a partial prize',async()=>{
  const db=fixture({players:hours.leaders});
  const result=await readMonthlyRanking('playtime','2026-12',db,hoursNow);
  assert.equal(result.groupBy,'account');
  assert.equal(result.coverage,'account_hours');
  assert.equal(result.state,'partial');
  assert.equal(result.trackingSince,hours.trackingSince);
  assert.deepEqual(result.entries.map(e=>[e.name,+e.score]),hours.leaders.map(r=>[r.name,r.seconds*1000]));
  assert.equal(result.entries.length,10);
  assert.equal((await readMonthlyRanking('playtime','2026-11',db,hoursNow)).entries.length,0);
  const end = new Date("2027-01-02T00:00Z");
  assert.equal(rankingPrize(await readMonthlyRanking('playtime','2026-12',db,end),end).winner,null);
  const staff={async execute(sql,params){return rosterQuery(sql,['player:'+hours.leaders[0].guid])??db.execute(sql,params)}};
  const filtered=await readMonthlyRanking('playtime','2026-12',staff,hoursNow);
  assert.equal(filtered.entries[0].name,hours.leaders[1].name);
  assert.equal(filtered.entries[0].rank,1);
});
test('a deleted, reassigned or renamed character cannot inherit an archived score',async()=>{
  const db=fixture({players:[{guid:'624',name:'Other'}, {guid:'671',name:'Blixer'}]});
  const result=await readMonthlyRanking('playtime','2026-12',db,hoursNow);
  assert.deepEqual(result.entries.map(e=>e.guid),['671']);
  await assert.rejects(readMonthlyRanking('playtime','2026-12',fixture({players:[]}),hoursNow),/not_ready/);
});
test('active monthly counters and the game module take precedence over the snapshot without doubling it',async()=>{
  for (const active of [true,false]){
    const result=await readMonthlyRanking('creatures','2026-12',fixture({samples:true,module:active}),now);
    assert.equal(result.coverage,active?'tracked_activity':'counter_samples');
    assert.equal(result.state,'partial');
    assert.deepEqual(result.entries.map(e=>e.score),['789']);
  }
});
test('a database failure is not turned into a successful snapshot',async()=>{
  await assert.rejects(readMonthlyRanking('pvp','2026-12',{async execute(){throw Error('offline')}},now),/offline/);
});
test('a stopped collector cannot claim a later month or hide the dated December results',async()=>{
  const db = {async execute(sql,params) {
    const setup=rosterQuery(sql); if(setup) return setup;
    if(sql.includes('ranking_status_public')) return [[{started_at:'2026-11-07T10:00:00Z',last_seen_at:'2026-11-30T23:59:00Z'}]];
    return fixture().execute(sql,params);
  }};
  assert.equal((await readMonthlyRanking('creatures','2026-12',db,now)).coverage,'new_characters');
  const empty=await readMonthlyRanking('creatures','2027-01',db,new Date('2027-01-03T00:00Z'));
  assert.equal(empty.state,'tracking_pending');
  assert.equal(empty.lastRecordedAt,null);
  assert.deepEqual(empty.entries,[]);
});
test('a later game module does not hide an earlier month collected by MySQL',async()=>{
  const sampled = fixture({samples:true});
  const db = {async execute(sql,params) {
    const setup=rosterQuery(sql); if(setup) return setup;
    if (sql.includes('ranking_status_public')) return [[{started_at:'2027-01-01T00:00:00Z',last_seen_at:'2027-01-02T00:00:00Z'}]];
    return sampled.execute(sql,params);
  }};
  const record=await readMonthlyRanking('creatures','2026-12',db,new Date('2027-01-02T00:00Z'));
  assert.equal(record.coverage,'counter_samples');
  assert.equal(record.entries[0].score,'789');
  assert.deepEqual(record.months,['2027-01','2026-12']);
  assert.equal(record.lastRecordedAt,'2026-12-12T18:55:00Z');
});
test('the total includes veterans, never wins a monthly prize and stays visible after rollover',async()=>{
  const source=JSON.parse(await readFile('src/data/rankings/playtime-total.json','utf8'));
  const db={async execute(sql,params) {
    const setup=rosterQuery(sql); if(setup) return setup;
    if(sql.includes('information_schema.TABLES')) return [[]];
    assert.match(sql,/source='new'/);
    return [source.leaders.filter(p=>params.includes(p.guid)).map(p=>({...p,class_id:1}))];
  }};
  for(const time of [new Date(source.recordedAt),new Date('2027-01-02T00:00:00Z')]){
    const total=await readLifetimePlaytime(db,time);
    assert.equal(total.coverage,'lifetime');
    assert.equal(total.entries.length,10);
    assert.deepEqual(total.entries.map(e=>[e.name,+e.score]),source.leaders.map(r=>[r.name,r.seconds*1000]));
    assert.equal(rankingPrize(total,time),null);
    assert.ok(total.entries.every((e,i,a)=>i===0||+e.score<=+a[i-1].score));
  }
});
test('all-time PvP keeps kill units and its original date, checks current names and never awards prizes',async()=>{
  const saved=JSON.parse(await readFile('src/data/rankings/pvp-total.json','utf8'));
  const db={async execute(sql){
    const setup=rosterQuery(sql); if(setup) return setup;
    if(sql.includes('information_schema.TABLES')) {
      assert.match(sql,/ranking_records_public/);
      return [[]];
    }
    assert.match(sql,/source='new'/);
    return [saved.leaders.map(({guid,name})=>({guid,name,class_id:1})).reverse()];
  }};
  const at=new Date('2027-01-02T00:00:00Z');
  const total=await readLifetime('pvp',db,at);
  assert.equal(total.lastRecordedAt,saved.recordedAt);
  assert.equal(total.metric,'pvp');
  assert.equal(total.coverage,'lifetime');
  assert.deepEqual(total.entries.map(e=>[e.name,+e.score]),saved.leaders.map(l=>[l.name,l.kills]));
  assert.equal(total.entries.length,10);
  assert.equal(rankingPrize(total,at),null);
  for (const [i,row] of saved.leaders.entries()) {
    const prev=saved.leaders[i-1];
    assert.ok(!prev || row.kills<prev.kills || (row.kills===prev.kills && row.guid>prev.guid));
  }
  await assert.rejects(readLifetime('pvp',db,new Date(Date.parse(saved.recordedAt)-1)),/not_ready/);
  const live=await readLifetime('pvp',{async execute(sql,params){
    const setup=rosterQuery(sql); if(setup) return setup;
    if(sql.includes('information_schema.TABLES'))return [[{installed:1}]];
    assert.match(sql,/c.source='new'/);
    assert.deepEqual(params,['pvp']);
    assert.match(sql,/WHERE r.metric=\? AND r.score>0 ORDER BY r.score DESC,r.guid ASC LIMIT 10/);
    return [[{guid:12,name:'Live',class_id:1,score:23}]];
  }},at);
  assert.equal(live.entries[0].score,'23');
  assert.equal(live.lastRecordedAt,at.toISOString());
});
test('the historical boss search includes past months, keeps the exact allowlist and stays outside monthly prizes',async()=>{
  for (const installed of [false,true]) {
    const db={async execute(sql,params){
      const setup=rosterQuery(sql); if(setup) return setup;
      if(sql.includes('information_schema.TABLES'))return [installed?[{installed:1}]:[]];
      assert.match(sql,/FROM ranking_encounters_public/);
      assert.doesNotMatch(sql,/occurred_local >=|quest/i);
      assert.equal(sql.includes('NOT EXISTS'),installed);
      assert.equal(sql.includes('FROM ranking_world_boss_public'),installed);
      assert.deepEqual(params.slice(-46),worldBossEntries);
      if(installed)assert.deepEqual(params.slice(1,47),worldBossEntries);
      return [[{guid:1,name:'Example',class_id:1,score:'32',by_boss:{50800:'12',2000113:'20'}}]];
    }};
    const data=await readBossHistory(db,now);
    assert.equal(data.bossFeedAvailable,installed);
    assert.equal(data.entries[0].score,'32');
    assert.equal(data.state,'partial');
    assert.equal(rankingPrize(data,now),null);
  }
});
test('a live lifetime view takes precedence and only returns the top 10',async()=>{
  const result=await readLifetimePlaytime({async execute(sql,params){
    const setup=rosterQuery(sql); if(setup) return setup;
    if(sql.includes('information_schema.TABLES')) return [[{installed:1}]];
    assert.match(sql,/ranking_account_hours_public/);
    assert.deepEqual(params,['total']);
    assert.match(sql,/ORDER BY h.played_ms DESC,h.guid ASC LIMIT 10/);
    return [[{guid:10,name:'Druidmasters',score:900000000,class_id:11}]];
  }},now);
  assert.equal(result.entries[0].score,'900000000');
  assert.equal(result.coverage,'lifetime');
  assert.equal(result.characterCount,undefined);
});
test('records use the same eligible Blackout roster, including the live top ten',async()=>{
  let cut;
  for (const metric of ['playtime','pvp','creatures']) {
    const saved=JSON.parse(await readFile('src/data/rankings/'+metric+'-total.json','utf8'));
    assert.match(saved.recordedAt,/Z$/);
    if(metric==='playtime') assert.equal(saved.groupBy,'account');
    else {
      cut??=[saved.recordedAt,saved.characters];
      assert.deepEqual([saved.recordedAt,saved.characters],cut);
    }
    const db={async execute(sql,params){
      const setup=rosterQuery(sql); if(setup) return setup;
      if(sql.includes('information_schema.TABLES')) return [[]];
      assert.match(sql,/source='new'/);
      assert.doesNotMatch(sql,/original|gmlevel/);
      assert.equal(params.length,10);
      return [[...saved.leaders].reverse()];
    }};
    const at=new Date(saved.recordedAt);
    const result=await readLifetime(metric,db,at);
    assert.equal(result.characterCount,saved.characters);
    assert.equal(result.entries.length,10);
    assert.equal(rankingPrize(result,at),null);
    const score=r=>metric==='playtime'?r.seconds*1000:r.kills;
    const expected=[...saved.leaders].sort((a,b)=>score(b)-score(a)||a.guid-b.guid);
    assert.deepEqual(result.entries.map(e=>[e.rank,+e.guid,e.name,+e.score]),expected.map((r,i)=>[i+1,r.guid,r.name,score(r)]));
  }
  const ddl=await readFile('ops/rankings/11-Historicos-Blackout.sql','utf8');
  assert.match(ddl,/acore_characters_new\.characters/);
  assert.match(ddl,/b\.source='new'/);
  assert.doesNotMatch(ddl,/acore_characters\.|original/);
  assert.match(ddl,/place_in_realm<=10/);
});
test('a live record cannot list the same Blackout character twice',async()=>{
  const db={async execute(sql,params){
    const setup=rosterQuery(sql); if(setup) return setup;
    if(sql.includes('information_schema.TABLES'))return [[{installed:1}]];
    assert.deepEqual(params,['creatures']);
    return [[{guid:5,name:'Twin',score:40},{guid:5,name:'Twin',score:16}]];
  }};
  await assert.rejects(readLifetime('creatures',db),/invalid_data/);
});
