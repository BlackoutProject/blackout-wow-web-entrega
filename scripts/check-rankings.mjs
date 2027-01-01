import assert from 'node:assert/strict';
import {test} from 'node:test';
import {rankingCopy} from '../src/lib/rankings/copy.ts';
import {advanceRankingMonth, rankingMetrics, rankingPath, parseRankingQuery, monthBounds, encounterWallTime, monthOptions, rankedEntries, playedTime, trackingDelayed, trackingWindow} from '../src/lib/rankings/protocol.ts';
const now=new Date('2026-12-12T13:00:00Z');
import {prizeCalendar,previousRankingMonth,rankingPrize} from '../src/lib/rankings/protocol.ts';
test('all locales keep one brief overview per leaderboard and name the unit for each category',()=>{
  for (const [locale,copy] of Object.entries(rankingCopy)) {
    assert.deepEqual(Object.keys(copy).sort(),Object.keys(rankingCopy.es).sort(),locale);
    assert.deepEqual(Object.keys(copy.column).sort(),[...rankingMetrics].sort(),locale);
    assert.match(copy.column.pvp,locale==="fr" ? /JcJ/ : /PvP/);
    for (const key of ['creditsRule','rules','start','goVote','calculation']) assert.ok(!(key in copy),locale);
    for (const note of [...Object.values(copy.overview),copy.hoursNote,copy.creaturesDetail]) {
      assert.ok(note.trim().length > 0 && note.length <= 110,locale);
      assert.doesNotMatch(note,/\{date\}|[0-9]{2}:[0-9]{2}:[0-9]{2}/);
    }
    assert.doesNotMatch(JSON.stringify(copy),/≥|>=|al menos|at least|pelo menos/i);
    assert.notEqual(copy.thisMonth,copy.total);
    assert.notEqual(copy.refreshing,copy.refresh);
  }
});
test('an all-time request cannot be mistaken for a competition month or a private vote query',()=>{
  for(const metric of ['pvp','playtime','creatures','votes']) {
    assert.deepEqual(parseRankingQuery(new URLSearchParams({category:metric,scope:'total'}),now),{metric,month:'2026-12',scope:'total'});
    for (const extra of ['&category=votes','&month=2026-11','&scope=total','&realm=original','&realm=all']) {
      assert.throws(()=>parseRankingQuery(new URLSearchParams('category='+metric+'&scope=total'+extra),now));
    }
  }
  for(const q of ['category=playtime&scope=total&month=2026-12','category=votes&scope=total&month=2026-12','category=playtime&scope=total&scope=total','category=creatures&realm=new','category=votes&scope=total&realm=new','scope=total'])
    assert.throws(()=>parseRankingQuery(new URLSearchParams(q),now));
});
test('the first instant of each UTC month is the award date of the previous month, including leap years',()=>{
  for(const [month,awardMonth] of [['2026-12','2027-01'],['2027-01','2027-02'],['2027-02','2027-03'],['2028-02','2028-03']]){
    assert.equal(previousRankingMonth(awardMonth),month);
    assert.deepEqual(prizeCalendar(month),{competitionMonth:month,awardMonth,awardAt:awardMonth+'-01T00:00:00.000Z'});
  }
});
test('no running, unverified, incomplete or stale standings can name a monthly winner',()=>{
  const winner={rank:1,guid:'10',name:'Druidmasters',score:'4567',classId:11};
  const now=new Date('2027-01-01T00:00:00.000Z');
  const data={month:'2026-12',metric:'playtime',coverage:'account_hours',groupBy:'account',state:'ready',entries:[winner],
    trackingSince:'2026-12-01T00:00:00Z',lastRecordedAt:'2027-01-01T00:00:00Z',fetchedAt:now.toISOString()};
  assert.equal(rankingPrize(data,now).winner,winner);
  assert.equal(rankingPrize({...data,entries:[]},now).status,'empty');
  assert.equal(rankingPrize(data,new Date(+now-1)).status,'open');
  assert.equal(rankingPrize({...data,month:'2026-11'},now),null);
  for(const [metric,coverage] of [['pvp','tracked_activity'],['creatures','counter_samples'],['votes','account_clicks']]){
    assert.equal(rankingPrize({...data,metric,coverage},now).winner,winner);
    assert.equal(rankingPrize({...data,metric,coverage:'lifetime'},now),null);
  }
  for(const change of [{state:'partial'},{state:'before_tracking'},{state:'tracking_pending'},{coverage:'new_characters'},
    {coverage:'verified_counts'},{coverage:'account_clicks'},{entries:[{...winner, minimum:true}]},{groupBy:undefined},
    {coverage:'recorded_encounters'},{lastRecordedAt:'2026-12-31T23:59:59Z'},{trackingSince:'2026-12-15T00:00:00Z'},{fetchedAt:'2026-12-31T23:59:59.999Z'}])
    assert.equal(rankingPrize({...data,...change},now).winner,null);
});
test('recorded dates describe the selected month, including an incomplete end of month',()=>{
  const jan=new Date('2027-01-03T00:00Z'), since='2026-11-30T00:00:00Z', latest='2027-01-02T00:00:00Z';
  assert.deepEqual(trackingWindow('2026-12',since,latest,jan),{
    state:'ready',trackingSince:'2026-12-01T00:00:00.000Z',lastRecordedAt:'2027-01-01T00:00:00.000Z'});
  assert.equal(trackingWindow('2026-12',since,'2026-12-25T00:00:00Z',jan).state,'partial');
  assert.equal(trackingWindow('2026-12',since,'2026-12-12T12:59:59Z',now).state,'ready');
  assert.equal(trackingWindow('2026-12',latest,latest,jan),null);
  assert.equal(trackingWindow('2026-12',since,since,jan),null);
  assert.equal(trackingWindow('2026-12',since,null,jan),null);
});
test('only the four categories and real non-future calendar months are accepted',()=>{
  for(const category of ['pvp','creatures','votes','playtime']) assert.equal(parseRankingQuery(new URLSearchParams({category,month:'2026-11'}),now).metric,category);
  for(const query of ['category=played;DROP','month=2026-13','month=2027-01','month=2026-00','month=2026-1','month=1999-12','category=pvp&category=votes','month=2026-11&month=2026-12','account=7']) assert.throws(()=>parseRankingQuery(new URLSearchParams(query),now));
  assert.deepEqual(parseRankingQuery(new URLSearchParams(),now),{metric:'creatures',month:'2026-12'});
  assert.equal(parseRankingQuery(new URLSearchParams(),now,'creatures').metric,'creatures');
  assert.deepEqual(rankingMetrics,['creatures','pvp','votes','playtime']);
  for (const suffix of ['', '&month=2026-11', '&scope=total']) {
    assert.throws(()=>parseRankingQuery(new URLSearchParams('category=bosses'+suffix),now),{code:'invalid_request', status:400});
  }
});
test('UTC month boundaries include leap days and December rollover',()=>{
  assert.equal((monthBounds('2024-02').end-monthBounds('2024-02').start)/86400000,29);
  assert.equal(monthBounds('2026-12').end.toISOString(),'2027-01-01T00:00:00.000Z');
});
test('Pacific encounter logs use DST-aware boundaries rather than a fixed offset',()=>{
  assert.equal(encounterWallTime(monthBounds('2026-11').start),'2026-10-31 17:00:00');
  assert.equal(encounterWallTime(monthBounds('2026-11').end),'2026-11-30 16:00:00');
  assert.equal(encounterWallTime(monthBounds('2026-07').start),'2026-06-30 17:00:00');
});
test('archives include selected missing months without inventing results',()=>{
  assert.deepEqual(monthOptions('2026-11','2026-12',now),['2026-12','2026-11']);
  assert.deepEqual(monthOptions(null,'2026-10',now),['2026-12','2026-11','2026-10']);
  assert.deepEqual(monthOptions(null,'2027-02',new Date('2027-02-01T00:00Z')),['2027-02','2027-01','2026-12']);
});
test('all live boards roll over at midnight UTC and on waking a suspended tab, preserving chosen archives',()=>{
  const before = new Date('2026-12-31T23:59:59.999Z'), midnight = new Date('2027-01-01T00:00:00Z');
  for (const category of ['pvp','creatures','votes','playtime']) {
    const live = new URL(rankingPath(category,'2026-12','2026-12'),'https://example.test');
    assert.equal(live.searchParams.has('month'),false);
    const pinned = new URL(live + '&month=2026-12#scores');
    const archive = new URL(rankingPath(category,'2026-11','2026-12'),live);
    for (const url of [live,pinned,archive]) {
      assert.equal(advanceRankingMonth(url,'2026-12',before),'2026-12');
      assert.equal(advanceRankingMonth(url,'2026-12',midnight),'2027-01');
      assert.deepEqual(parseRankingQuery(url.searchParams,midnight),{metric:category,month:url===archive?'2026-11':'2027-01'});
      assert.equal(advanceRankingMonth(url,'2027-01',new Date('2027-03-05T00:00Z')),'2027-03');
    }
    assert.equal(pinned.hash,'#scores');
  }
});
test('output caps at ten, preserves big integers, excludes private source fields',()=>{
  const rows=Array.from({length:12},(_,i)=>({guid:String(i+1),name:'Fixture',class_id:1,score:'9007199254740993',email:'private',account_sort:99}));
  const result=rankedEntries(rows); assert.equal(result.length,10); assert.equal(result[9].rank,10); assert.equal(result[0].score,'9007199254740993'); assert.ok(!JSON.stringify(result).includes('private')); assert.ok(!('account_sort' in result[0]));
  assert.throws(()=>rankedEntries([{guid:'../bad',score:'12'}])); assert.throws(()=>rankedEntries([{guid:'1',score:'0'}]));
});
test('total playtime keeps full days, minutes and seconds without rounding up',()=>{
  assert.equal(playedTime('7199999','en'),'1 h 59 min 59 s');
  assert.equal(playedTime('3600000','es'),'1 h 00 min 00 s');
  assert.equal(playedTime('59999','es'),'0 h 00 min 59 s');
  assert.equal(playedTime('999','pt'),'< 1 s');
  assert.equal(playedTime('214063000','es'),'59 h 27 min 43 s');
  assert.equal(playedTime('2678400000','es'),'744 h 00 min 00 s');
});
test('a five-minute sample is current, snapshots are dated and closed months never go stale',()=>{
  const sample={month:'2026-12',fetchedAt:now.toISOString(),coverage:'counter_samples',lastRecordedAt:'2026-12-12T12:55:00Z'};
  assert.equal(trackingDelayed(sample),false);
  assert.equal(trackingDelayed({...sample,coverage:'tracked_activity'}),true);
  sample.lastRecordedAt='2026-12-12T12:48:00Z';
  assert.equal(trackingDelayed(sample),true);
  assert.equal(trackingDelayed({...sample,coverage:'new_characters'}),false);
  assert.equal(trackingDelayed({...sample,month:'2026-11'}),false);
});
