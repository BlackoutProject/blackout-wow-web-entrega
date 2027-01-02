import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { BlobError } from '@vercel/blob';
import mysql from 'mysql2/promise';
import { rankingPrize } from '../src/lib/rankings/protocol.ts';
import { digest } from '../src/lib/voting/protocol.ts';
import { applyMailReceipts } from '../src/lib/voting/token-mail.ts';
import { rankingEligibility } from '../src/lib/rankings/eligibility.ts';
import { voterCharacters, matchFirstCharacters, matchRankedCharacters } from '../src/lib/rankings/voter-characters.ts';
import { webLedger, configuredWebLedger, validateVoteLedger, votePaths, privateStore } from '../src/lib/voting/web-ledger.ts';
import { mysqlVoteStore } from '../src/lib/voting/mysql-store.ts';
import { latestSummary, readVoteCoinsResponse } from '../src/lib/voting/use-vote-coins.ts';
import { walletDisplay } from '../src/lib/voting/wallet-copy.ts';
import { newVoteRequestId, voteDirectory } from '../src/lib/voting/directory.ts';
import { GET, POST } from '../src/app/api/vote-coins/route.ts';
import { GET as ranking } from '../src/app/api/rankings/route.ts';
import { verifyVoteAccounting } from './verify-vote-accounting.mjs';

const click = (provider='topg') => ({ provider, requestId:randomUUID() });
test('frozen private archive is read-only and untracked wallets never show a zero balance',()=>{
  assert.equal(privateStore('store_test').replace,undefined);
  const noHistory={balance:null,recentBalance:'0',pendingCount:0};
  for(const lang of ['es','pt','en','de','it','ru']) {
    const display=walletDisplay(noHistory,lang);
    assert.equal(display.amount,null);
    assert.ok(display.note);
    assert.equal(walletDisplay({balance:'0'},lang).amount,'0');
  }
});
function setup() {
  let time = Date.parse('2026-12-31T23:59:00Z');
  const files = new Map();
  const store = {
    async read(path) {
      return structuredClone(files.get(path) ?? { ledger:{version:1, accounts:{}}, etag:'0' });
    },
    async replace(path, ledger, etag) {
      if ((files.get(path)?.etag ?? '0') !== etag) return false;
      files.set(path, { ledger:structuredClone(ledger), etag:randomUUID() });
      return true;
    },
  };
  return { api:webLedger(store,()=>new Date(time)), store, tick:ms=>{time+=ms;} };
}
test('every Blackout coin deadline blocks through the last millisecond and opens once at expiry',async()=>{
  const windows = [
    [90, 'serveurprive privateservernet'],
    [120, 'rankserveur'],
    [360, 'topg toprealms'],
    [720, 'gametop gamestop200 epictop100 x100top topserver privateserverindex xtremetop100 mmotopforge supremetop100 mmotop100 gtopservers topprivateservers topofmmos mutop100 topforge rankmu pvperz vtop100 rulocus dangertop100 privategameservers elitetop100x topserversgames gamingtoplist servertop100 mmtop200'],
    [1440, 'gtop100 ggserverlist warperia rankedprivate privateserverws playserverlist toppsarena gametoor mtop bestservers etopgames topserverssite'],
  ];
  assert.deepEqual(windows.flatMap(([,keys])=>keys.split(' ')).sort(),voteDirectory.map(s=>s.key).sort());
  for (const [minutes,keys] of windows) for (const key of keys.split(' ')) {
    const {api,tick}=setup();
    const receipt=await api.credit('1',click(key));
    const deadline=summary=>summary.providers.find(site=>site.key===key).nextVoteAt;
    assert.equal(Date.parse(deadline(receipt))-Date.parse(receipt.serverNow),minutes*60000,key);
    tick(minutes*60000-1);
    const early=await api.credit('1',click(key));
    assert.equal(early.code,'cooldown',key);
    assert.equal(deadline(early),deadline(receipt),key);
    tick(1);
    assert.equal(deadline(await api.balance('1')),null,key);
    assert.equal((await api.credit('1',click(key))).balance,'2',key);
    assert.equal((await api.credit('1',click(key))).code,'cooldown',key);
  }
});
test('XtremeTop100 and X100Top have independent 12-hour timers and share one account balance',async()=>{
  const {api,tick}=setup();
  await api.credit("1",click("x100top"));
  tick(60000);
  const receipt=await api.credit("1",click("xtremetop100"));
  assert.equal(receipt.balance,"2");
  assert.equal(receipt.history[0].provider,"XtremeTop100");
  tick(12*3600000-60000);
  assert.equal((await api.credit("1",click("xtremetop100"))).code,"cooldown");
  assert.equal((await api.credit("1",click("x100top"))).balance,"3");
  tick(60000);
  assert.equal((await api.credit("1",click("xtremetop100"))).balance,"4");
  assert.equal((await api.balance("2")).balance,"0");
});
test('prebuild checks every month without writing and catches duplicated receipts or misplaced wallets',async()=>{
  const {api,store,tick}=setup();
  for(let i=1;i<=13;i++)await api.credit(String(i),click());
  tick(120000);
  await api.credit('1',click('gtop100'));
  const clock=()=>new Date('2027-01-03T00:00:00Z');
  const calls=[];
  await verifyVoteAccounting({read:async path=>{calls.push(path);return store.read(path);}},clock);
  assert.equal(new Set(calls).size,4);
  assert.equal(calls.length,4);
  assert.equal((await api.balance('1')).balance,'2');
  await assert.rejects(verifyVoteAccounting({read:async path=>{
    const data=await store.read(path);
    for (const wallet of Object.values(data.ledger.accounts)) wallet.events.push(wallet.events[0]);
    return data;
  }},clock),/Repeated vote/);
  await assert.rejects(verifyVoteAccounting({read:path=>store.read(calls[(calls.indexOf(path)+1)%4])},clock),/Misplaced vote/);
});
test('all directories credit both accounts independently and return their cooldown to older browsers',async()=>{
  const {api}=setup();
  const older={getRandomValues:array=>crypto.getRandomValues(array)};
  for(const account of ['101','102']) {
    let coins=0;
    for (const {key:provider} of voteDirectory) {
      const requestId=newVoteRequestId(older);
      const result=await api.credit(account,{provider,requestId});
      const receipt=await readVoteCoinsResponse(Response.json(result));
      assert.equal(receipt.balance,String(++coins));
      assert.ok(receipt.providers.find(p=>p.key===provider).nextVoteAt);
      assert.equal((await api.credit(account,{provider,requestId})).code,'already_recorded');
      assert.equal((await api.credit(account,click(provider))).code,'cooldown');
    }
    assert.equal((await api.balance(account)).balance,String(voteDirectory.length));
  }
});
test('concurrent accounts, duplicate requests and provider cooldowns never double-credit', async()=>{
  const {api,store}=setup(), other=webLedger(store,()=>new Date('2026-12-31T23:59:00Z'));
  const request=click();
  const [a,b]=await Promise.all([api.credit('1',request),other.credit('1',request)]);
  assert.deepEqual([a.code,b.code].sort(),['already_recorded','credited']);
  const raced=await Promise.all([api.credit('1',click('gtop100')),other.credit('1',click('gtop100'))]);
  assert.deepEqual(raced.map(r=>r.code).sort(),['cooldown','credited']);
  assert.equal((await api.balance('1')).balance,'2');
  assert.equal((await api.balance('2')).balance,'0');
  assert.equal((await api.credit('2',request)).balance,'1');
  await assert.rejects(api.credit('1',{...request,provider:'gametop'}),{status:409});
  const duplicate=await api.credit('1',click());
  assert.equal(duplicate.code,'cooldown');
  assert.equal(duplicate.url,undefined);
  assert.equal(duplicate.providers.find(site=>site.key==='topg').nextVoteAt,'2027-01-01T05:59:00.000Z');
  assert.equal(JSON.stringify(duplicate).includes(request.requestId),false);
  assert.deepEqual(await readVoteCoinsResponse(Response.json(duplicate)),duplicate);
});
test('retired directories retain receipts and scores but cannot issue coins or show timers',async()=>{
  const {api,store}=setup();
  const retired={silkroadtop:"SilkroadTopServers",voterank:"VoteRank",topmmo:"TopMMO.online",gameservertop:"GameServerTop","privateserverhub":"PrivateServerHub","serverlist101":"ServerList101","nostalgic":"Nostalgic.gg","privateservers":"PrivateServers.com","privateserversio":"PrivateServers.io","wowservers":"WoWServers.net","mmorpgtop":"MMORPG.top","top100arena":"Top100Arena","arenatop100":"ArenaTop100"};
  const {votePaths}=await import('../src/lib/voting/web-ledger.ts');
  await api.credit("8",click());
  for(const path of votePaths){
    const {ledger,etag}=await store.read(path);
    const wallet=Object.values(ledger.accounts)[0];
    if(!wallet)continue;
    for(const key of Object.keys(retired)){
      wallet.events.push([wallet.events[0][0],key,randomUUID()]);
      await assert.rejects(api.credit("8",click(key)),{code:"invalid_request"});
    }
    await store.replace(path,validateVoteLedger(ledger),etag);
    wallet.events.push([wallet.events[0][0],"not_a_provider",randomUUID()]);
    assert.throws(()=>validateVoteLedger(ledger),{code:"invalid_ledger"});
  }
  const wallet=await api.balance("8");
  const total = Object.keys(retired).length + 1;
  assert.equal(wallet.balance,String(total));
  assert.deepEqual(wallet.history.map(r=>r.provider),[...Object.values(retired).reverse(),"TopG"]);
  assert.ok(wallet.providers.every(p=>!(p.key in retired)));
  assert.equal((await api.ranking("2026-12")).entries[0].score,String(total));
  assert.equal((await api.credit("8",click("gtop100"))).balance,String(total+1));
});
test('month transitions keep the account balance and rank ten distinct anonymous aliases',async()=>{
  const {api,tick}=setup();
  for(let n=1;n<=13;n++) await api.credit(String(n),click());
  const current=await api.credit('3',click('ggserverlist'));
  tick(60000);
  assert.equal((await api.credit('3',click('epictop100'))).balance,'3');
  assert.equal((await api.credit('3',click())).code,'cooldown');
  const past=await api.ranking('2026-12'), now=await api.ranking('2027-01');
  assert.equal(past.entries.length,10);
  assert.deepEqual(past.entries[0],{rank:1,guid:null,classId:null,score:'2',name:current.alias});
  assert.equal(now.entries.length,1);
  assert.equal(now.entries[0].score,'1');
  assert.deepEqual(now.months,['2027-01','2026-12']);
  const total=await api.ranking('total');
  assert.equal(total.coverage,'lifetime');
  assert.equal(total.groupBy,'account');
  assert.equal(total.entries.length,10);
  assert.equal(total.entries[0].score,'3');
  assert.equal(total.entries[0].name,current.alias);
});
test('December counts only elapsed UTC clicks, preserving the cumulative wallet',async()=>{
  const {api,tick}=setup();
  tick(Date.parse('2026-11-30T23:59:59.999Z')-Date.parse('2026-12-31T23:59:00Z'));
  await api.credit('4',click());
  tick(1);
  await api.credit('4',click('ggserverlist'));
  tick(1000);
  await api.credit('4',click('gtop100'));
  tick(-1000);
  assert.equal((await api.ranking('2026-11')).entries[0].score,'1');
  assert.equal((await api.ranking('2026-12')).entries[0].score,'1');
  assert.equal((await api.ranking('total')).entries[0].score,'2');
  tick(1000);
  assert.equal((await api.ranking('2026-12')).entries[0].score,'2');
  assert.equal((await api.balance('4')).balance,'3');
});
test('history is bounded but old retries never credit again',async()=>{
  const {api,tick}=setup(), first=click();
  await api.credit('9',first);
  for(let i=0;i<21;i++){tick(6*3600000);await api.credit('9',click());}
  tick(6*3600000);
  const result=await api.credit('9',first);
  assert.equal(result.code,'already_recorded');
  assert.equal(result.balance,'22');
  assert.equal(result.history.length,20);
  assert.equal(result.history[0].id,'22');
});

test('omitting a staff wallet promotes the next player without losing personal votes or cooldown',async()=>{
  const {api}=setup();
  for(let i=1;i<=11;i++)await api.credit(String(i),click());
  const owner=await api.credit('4',click('ggserverlist'));
  const key=digest('blackout-web-v1:4').toString('hex');
  const codes=['check','wallet:'+key].map(t=>digest('blackout-omit-v1:test:'+t).toString('hex').slice(0,24));
  const allowed=rankingEligibility('test',codes);
  const board=await api.ranking('2026-12',async ranked=>{
    assert.equal(ranked.length,10);
    assert.ok(!ranked.some(row=>row.key===key));
    return {source:'live',profiles:new Map(ranked.map(({key},i)=>[key,{guid:String(i+1),name:'Hero'+i,class_id:1}]))};
  },allowed.wallet);
  assert.equal(board.entries.length,10);
  assert.ok(board.entries.every((e,i)=>e.score==='1' && e.rank===i+1 && e.name!==owner.alias));
  assert.equal((await api.balance('4')).balance,'2');
  assert.equal((await api.credit('4',click())).code,'cooldown');
  assert.ok(!JSON.stringify(board).includes(key));
});
test('only linked characters rank, with no placeholder or alias fallback on a failed lookup',async()=>{
  const {api}=setup();
  for(let i=1;i<=13;i++)await api.credit(String(i),click());
  const user=await api.credit('4',click('ggserverlist'));
  const key=digest('blackout-web-v1:4').toString('hex');
  let lookup;
  const board=await api.ranking('2026-12',async ranked=>{
    lookup=ranked.map(row=>row.key);
    return {source:'live',profiles:new Map([[key,{name:'Shàdow',guid:'142',class_id:6}],
      [lookup[1],{name:' ',guid:'13',class_id:2}],[lookup[2],{name:'Duplicate',guid:'142',class_id:6}],
      [lookup[3],{name:'Invalid',guid:'0',class_id:3}]])};
  });
  assert.equal(lookup.length,13);
  assert.equal(lookup[0],key);
  assert.equal(board.voterRoster,'live');
  assert.deepEqual(board.entries,[{rank:1,name:'Shàdow',guid:'142',classId:6,score:'2'}]);
  assert.ok(!JSON.stringify(board).includes(user.alias));
  assert.ok(lookup.every(k=>!JSON.stringify(board).includes(k)));
  await assert.rejects(api.ranking('2026-12',async()=>{throw Error('offline')}),/offline/);
  await assert.rejects(api.ranking('total',undefined,()=>true,'credits'),{code:'not_ready'});
  assert.equal((await api.balance('4')).balance,'2');
  assert.equal((await api.balance('1')).balance,'1');
  assert.equal((await api.credit('1',click())).code,'cooldown');
  assert.equal((await api.credit('1',click('ggserverlist'))).balance,'2');
});

test('the dated roster requires a unique exact match of wallet, server, character and Unicode name',()=>{
  const row={guid:'142',name:'Shàdow',class_id:6},other={...row,guid:'666'};
  const key=digest('blackout-web-v1:4').toString('hex');
  const code=guid=>digest(`blackout-voter-v1:realm:${key}:${guid}:5368C3A0646F77`).toString('hex');
  const codes=new Set([code('142')]);
  const match=(roster,server='realm')=>matchFirstCharacters([key,'unrelated'],roster,server,codes);
  assert.deepEqual(match([row,other]).get(key),row);
  assert.equal(match([row,other]).size,1);
  assert.equal(match([row],'other').size,0);
  assert.equal(match([{...row,name:'Shadow'}]).size,0);
  assert.equal(match([other]).size,0);
  codes.add(code('666'));
  assert.equal(match([row,other]).size,0);
});

test('dated roster fills gaps across scores and ties, skipping GM, ambiguous and missing characters',()=>{
  const roster=Array.from({length:45},(_,i)=>({guid:String(i+1),name:'Hero'+(i+1),class_id:1}));
  const candidates=roster.map(({guid},i)=>({key:'key'+guid,score:i<12?40-i:i<34?10:4}));
  const codes=new Set();
  function link(index,guid){
    const name=Buffer.from('Hero'+guid).toString('hex').toUpperCase();
    codes.add(digest(`blackout-voter-v1:test:${candidates[index].key}:${guid}:${name}`).toString('hex'));
  }
  link(4,44);
  link(12,1); link(12,33); // ambiguous, across two batches
  link(13,2); // staff
  for(let i=14;i<20;i++)link(i,i+1);
  for(let i=34;i<45;i++)link(i,i+1);
  const result=matchRankedCharacters(candidates,roster,'test',codes,guid=>guid!=='2');
  assert.deepEqual([...result.values()].map(row=>Number(row.guid)),[44,15,16,17,18,19,20,35,36,37]);
  assert.equal(matchRankedCharacters(candidates,[],'test',codes,()=>true).size,0);
});

test('a live link takes precedence, a character without a link cannot inherit a vote',async()=>{
  const key=digest('blackout-web-v1:4').toString('hex');
  const row={guid:'142',name:'Shàdow',class_id:6};
  let calls=0;
  const db={async execute(sql,params){
    calls++;
    assert.match(sql,/^SELECT /);
    if(sql.includes('information_schema.TABLES')) return [[{live:1}]];
    assert.match(sql,/ranking_first_character/);
    assert.deepEqual(params,[key]);
    return [[{...row,wallet_key:key}]];
  }};
  const lookup=keys=>voterCharacters(keys.map(key=>({key,score:1})),()=>true,db);
  const {profiles,source}=await lookup([key]);
  assert.equal(source,'live');
  assert.deepEqual(profiles.get(key),row);
  await assert.rejects(lookup(['not-a-key']),/invalid_roster_lookup/);
  await assert.rejects(lookup([key,key]),/invalid_roster_lookup/);
  assert.equal(calls,2);
});
function mockSql(){
  let rows=new Map(), prior;
  let imports=0;
  const run=fn=>fn({async query(command) {
    if(command==='START TRANSACTION'){assert.equal(prior,undefined);prior=structuredClone(rows);return;}
    assert.ok(prior);
    if(command==='ROLLBACK')rows=prior;
    else assert.equal(command,'COMMIT');
    prior=undefined;
  },async execute(sql,params) {
    const [slot,revision,document]=params;
    if(sql.includes('web_vote_read_v1'))return [[rows.has(slot)?[structuredClone(rows.get(slot))]:[]]];
    if(sql.includes('web_vote_import_v1')){
      imports++;
      assert.equal(params.length,4);
      if(rows.size)throw Object.assign(Error(),{code:'ER_DUP_ENTRY'});
      params.forEach((value,i)=>rows.set(i,{bucket:i,revision:1,document_json:value}));
      return [{affectedRows:4}];
    }
    assert.match(sql,/web_vote_save_v1/);
    const row=rows.get(slot);
    if(String(row.revision)!==revision)return [{affectedRows:0}];
    row.document_json=document;row.revision++;
    return [{affectedRows:1}];
  }});
  return {run,importCount:()=>imports,snapshot:()=>structuredClone(rows)};
}
test('guests, GM and player sessions see identical standings with only eligible players',async t=>{
  const config={
    BLACKOUT_VOTES_STORE_ID:'store_test',VERCEL_ENV:'production',VOTE_CLICKS_ENABLED:'false',
    RANKINGS_ENABLED:'true', ARMORY_ENABLED:'true', ARMORY_DB_HOST:'localhost', ARMORY_DB_PORT:'3306',
    ARMORY_DB_USER:'qa', ARMORY_DB_PASSWORD:'qa', BLACKOUT_MYSQL_TLS_PROFILE:''
  };
  const original={...process.env};
  t.after(()=>Object.keys(config).forEach(k=>{
    if(original[k]==null)delete process.env[k];else process.env[k]=original[k];
  }));
  Object.assign(process.env,config);
  const {run}=mockSql();
  const archive={read:async()=>{throw new BlobError('unavailable');}};
  const ledger=webLedger(mysqlVoteStore(archive,votePaths,validateVoteLedger,run,run));
  const gmVote=await ledger.credit('4',click());
  await ledger.credit('4',click('gtop100'));
  const playerVote=await ledger.credit('5',click());
  const staff=digest('blackout-web-v1:4').toString('hex');
  const player=digest('blackout-web-v1:5').toString('hex');
  // Only one player has new clicks. Other participants have dated credits.
  const recipients = Array.from({length:32},(_,i)=>digest('blackout-web-v1:'+(i+6)).toString('hex'));
  const issuedAt = Date.now();
  await run(async db=>{
    for(let i=0;i<votePaths.length;i++){
      const [[[{revision,document_json}]]]=await db.execute('CALL web_vote_read_v1(?)',[i]);
      const row=JSON.parse(document_json);
      const amounts=Object.fromEntries([staff,player,...recipients]
        .filter(k=>parseInt(k.slice(0,2),16)%votePaths.length===i)
        .map(k=>[k,k===staff||recipients.indexOf(k)>=9?230:k===recipients[0]?210:100]));
      row.award={version:1,issuedAt,openingGiftAt:issuedAt,amounts};
      await db.execute('CALL web_vote_save_v1(?,?,?)',[i,String(revision),JSON.stringify(row)]);
    }
  });
  const codes=['check','wallet:'+staff].map(tag=>({code:digest('blackout-omit-v1:test:'+tag).toString('hex').slice(0,24)}));
  let queries=0;
  t.mock.method(mysql,'createConnection',async()=>({
    async end(){},
    async execute(sql,params){
      if(sql.includes('@@server_uuid AS server_id'))return [[{server_id:'test',live:1}]];
      if(sql.includes('ranking_first_character')){
        assert.ok(!params.includes(staff));
        assert.match(sql,/c.source='new'/);
        // All of the highest scores belong to accounts without a current character.
        return [params.filter(k=>recipients.indexOf(k)<9).map(k=>k===player?{wallet_key:player,guid:'15',name:'Player',class_id:6}:
          {wallet_key:k,guid:String(recipients.indexOf(k)+16),name:'Hero'+recipients.indexOf(k),class_id:3})];
      }
      if(sql.includes('read_ranking_exclusions()'))return [[codes]];
      assert.match(sql,/web_vote_read_v1/);
      queries++;
      return run(db=>db.execute(sql,params));
    }
  }));
  const fetch=t.mock.method(globalThis,'fetch',async()=>assert.fail('Public rankings must not contact auth or Blob'));
  const read=(token,scope)=>ranking(new Request('https://blackout-wow.com/api/rankings?category=votes'+scope,
    {headers:token?{Authorization:'Bearer '+token}:{}}));
  for(const scope of ['','&scope=total','&month='+new Date().toISOString().slice(0,7)])for(const token of [null,'staff','player','expired']){
    // Lifetime standings must keep reading SQL even without an archive binding.
    if(scope)delete process.env.BLACKOUT_VOTES_STORE_ID;
    const response=await read(token,scope);
    assert.equal(response.status,200);
    assert.equal(response.headers.get('cache-control'),'private, no-store');
    const body=await response.json();
    assert.equal(body.coverage,scope==='&scope=total'?'lifetime':'account_clicks');
    assert.equal(body.voteArchivePending,true);
    assert.equal(body.viewerExcluded,undefined);
    assert.equal(body.voteBasis,'credits');
    assert.equal(body.entries.length,10);
    assert.deepEqual(body.entries[0],{rank:1,name:'Hero0',guid:'16',classId:3,score:'310'});
    assert.deepEqual(body.entries[1],{rank:2,name:'Player',guid:'15',classId:6,score:'101'});
    assert.deepEqual(body.entries.slice(2).map(e=>e.name),recipients.slice(1,9).map((_,i)=>'Hero'+(i+1)));
    assert.ok(body.entries.slice(2).every(e=>e.score==='100'));
    assert.ok(recipients.every(key=>!JSON.stringify(body).includes(key)));
    for(const secret of [staff,player,gmVote.alias,playerVote.alias,'accountId','balance'])
      assert.ok(!JSON.stringify(body).includes(secret));
  }
  assert.equal(fetch.mock.callCount(),0);
  assert.equal(queries,2*votePaths.length);
});
test('one atomic import preserves receipts, deadlines and standings and retires Blob',async()=>{
  const {store,api}=setup();
  const first=click();
  const before=await api.credit('22',first);
  const {run,importCount}=mockSql();
  let reads=0;
  const archive={read:path=>{reads++;return store.read(path);}};
  const target=mysqlVoteStore(archive,votePaths,validateVoteLedger,run,run);
  const live=webLedger(target,()=>new Date(before.serverNow));
  await verifyVoteAccounting(target,()=>new Date(before.serverNow));
  assert.equal(importCount(),1);
  assert.equal((await live.balance('22')).alias,before.alias);
  assert.equal((await live.credit('22',first)).code,'already_recorded');
  assert.equal((await live.credit('22',click())).code,'cooldown');
  const pair=await Promise.all([live.credit('22',click('gtop100')),live.credit('22',click('gtop100'))]);
  assert.deepEqual(pair.map(p=>p.code).sort(),['cooldown','credited']);
  assert.equal((await live.balance('22')).balance,'2');
  assert.equal((await live.ranking('total')).entries[0].score,'2');
  assert.equal(reads,4);
});
test('suspended Blob: durable queue, no fake balance or roster, safe replay, reconcile with old cooldown',async()=>{
  const {store,api}=setup();
  const before=await api.credit('42',click('gtop100'));
  const {run}=mockSql();
  let blocked=true, now=Date.parse(before.serverNow)+5000;
  const source={read:path=>{if(blocked)throw new BlobError('unavailable');return store.read(path);}};
  const reconnect=()=>webLedger(mysqlVoteStore(source,votePaths,validateVoteLedger,run,run,()=>now),()=>new Date(now));
  const request=click();
  const queued=await reconnect().credit('42',request);
  assert.equal(queued.credited,false);
  assert.equal(queued.code,'queued');
  assert.equal(queued.balance,null);
  assert.equal(queued.pendingCount,1);
  assert.equal((await readVoteCoinsResponse(Response.json(queued,{status:202}))).pendingCount,1);
  assert.equal((await reconnect().credit('42',request)).pendingCount,1);
  assert.equal((await reconnect().credit('42',click())).code,'cooldown');
  assert.equal((await reconnect().credit('42',click('gtop100'))).pendingCount,2);
  const pending=await reconnect().ranking('total');
  assert.equal(pending.voteArchivePending,true);
  assert.equal(pending.state,'partial');
  assert.equal(pending.entries[0].score,'2');
  assert.equal(rankingPrize(pending,new Date(now)),null);
  const monthly=await reconnect().ranking('2026-12');
  assert.equal(monthly.entries[0].score,'2');
  assert.equal(monthly.coverage,'account_clicks');
  assert.equal(rankingPrize(monthly,new Date('2027-01-03')).status,'unconfirmed');
  assert.equal(rankingPrize({...monthly,state:'ready',fetchedAt:'2027-01-03T00:00:00Z'},new Date('2027-01-03')).winner,null);
  const hidden=await reconnect().ranking('2026-12',async()=>assert.fail('no staff lookup'),()=>false);
  assert.equal(hidden.entries.length,0);
  assert.equal(hidden.trackingSince,null);
  assert.equal(hidden.lastRecordedAt,null);
  assert.equal(hidden.voteArchivePending,true);
  assert.equal((await reconnect().ranking('2026-11')).entries.length,0);
  blocked=false;
  now+=610000;
  const recovered=await reconnect().balance('42');
  assert.equal(recovered.alias,before.alias);
  assert.equal(recovered.balance,'2');
  assert.deepEqual(recovered.history.map(r=>r.provider),['TopG','GTop100']);
  assert.equal((await reconnect().credit('42',request)).code,'already_recorded');
  const restored=await reconnect().ranking('total');
  assert.equal(restored.entries[0].score,'2');
  assert.equal(restored.voteArchivePending,undefined);
  assert.equal(restored.state,'ready');
});
test('new coins count after the archive cooldown, even before recovery, and never double on replay',async()=>{
  const {store,api}=setup();
  const prior=await api.credit('42',click('gtop100'));
  const {run}=mockSql();
  let blocked=true, now=Date.parse(prior.serverNow)+1000;
  const source={read:path=>{if(blocked)throw new BlobError('unavailable');return store.read(path);}};
  const reconnect=()=>webLedger(mysqlVoteStore(source,votePaths,validateVoteLedger,run,run,()=>now),()=>new Date(now));
  const queued=await reconnect().credit('42',click('gtop100'));
  assert.equal(queued.recentBalance,'0');
  assert.equal(queued.recentHistory[0].pending,true);
  assert.equal(walletDisplay(queued,'es').label,'Por confirmar');
  assert.equal(walletDisplay(queued,'es').amount,'1');
  assert.equal(queued.providers.filter(p=>p.nextVoteAt).length,1);
  assert.equal(queued.providers.filter(p=>!p.nextVoteAt).length,voteDirectory.length-1);
  now+=6*3600000;
  const request=click('topg');
  const fresh=await reconnect().credit('42',request);
  assert.equal(fresh.credited,true);
  assert.equal(fresh.code,'credited');
  assert.equal(fresh.balance,null);
  assert.equal(fresh.pendingCount,1);
  assert.equal(fresh.recentBalance,'1');
  assert.equal(walletDisplay(fresh,'es').label,'Tokens nuevos');
  assert.deepEqual(fresh.recentHistory.map(x=>[x.provider,x.pending]),[['TopG',false],['GTop100',true]]);
  assert.deepEqual(await readVoteCoinsResponse(Response.json(fresh)),fresh);
  assert.equal(latestSummary(fresh,queued),fresh);
  assert.equal((await reconnect().credit('42',request)).code,'already_recorded');
  assert.equal((await reconnect().credit('42',click('topg'))).code,'cooldown');
  assert.equal((await reconnect().balance('42')).recentBalance,'1');
  now+=18*3600000;
  assert.equal((await reconnect().credit('42',click('gtop100'))).recentBalance,'2');
  blocked=false;
  now+=610000;
  const restored=await reconnect().balance('42');
  assert.equal(restored.balance,'3');
  assert.equal(restored.pendingCount,undefined);
  assert.equal(latestSummary(restored,fresh),restored);
  assert.deepEqual(restored.history.map(r=>r.provider),['GTop100','TopG','GTop100']);
  await assert.rejects(readVoteCoinsResponse(Response.json({...fresh,recentHistory:[]})));
});
test('one returning player recovers every shard; a stale version cannot leave a partial restore',async()=>{
  const {store,api}=setup();
  const old=new Map();
  for(let n=1;n<=64;n++){const id=String(n);old.set(id,await api.credit(id,click('topg')));}
  const {run,snapshot}=mockSql();
  let now=Date.parse('2027-01-03T00:00:00Z'),blocked=true,conflict=false;
  const source={read:p=>{if(blocked)throw new BlobError('blocked');return store.read(p);}};
  const save=fn=>run(db=>fn({...db,execute:(sql,args)=>{
    if(conflict&&sql.includes('web_vote_save')&&args[0]===3)return [{affectedRows:0}];
    return db.execute(sql,args);
  }}));
  const reconnect=()=>webLedger(mysqlVoteStore(source,votePaths,validateVoteLedger,run,save,()=>now),()=>new Date(now));
  const req=click('gtop100');
  await reconnect().credit('1',req);
  const before=snapshot();
  blocked=false;
  conflict=true;
  now+=660000;
  assert.equal((await reconnect().balance('1')).balance,null);
  assert.deepEqual(snapshot(),before);
  conflict=false;
  assert.equal((await reconnect().balance('1')).balance,'2');
  assert.equal(snapshot().size,4);
  for(const row of snapshot().values())assert.equal(JSON.parse(row.document_json).pendingArchive,undefined);
  blocked=true;
  for(const [id,prior] of old){
    const data=await reconnect().balance(id);
    assert.equal(data.alias,prior.alias);
    assert.equal(data.balance,id==='1'?'2':'1');
  }
  assert.equal((await reconnect().credit('1',req)).code,'already_recorded');
});
test('SQL gifts and opening balances survive voting and recovery without creating receipts',async()=>{
  const {store,api}=setup();
  const accountKey=id=>digest('blackout-web-v1:'+id).toString('hex');
  await api.credit('8',click('topg'));
  await api.credit('9',click('topg'));
  const {run}=mockSql();
  let blocked=true,now=Date.parse('2027-01-05T05:30:00Z');
  const source={read:p=>{if(blocked)throw new BlobError('blocked');return store.read(p);}};
  const reconnect=()=>webLedger(mysqlVoteStore(source,votePaths,validateVoteLedger,run,run,()=>now),()=>new Date(now));
  const first=click('gtop100');
  await reconnect().credit('8',first);
  const awards=Array.from({length:4},()=>({version:1,issuedAt:now,amounts:{}}));
  for(let id=1;id<=64;id++){
    const key=accountKey(id);
    awards[parseInt(key.slice(0,2),16)%4].amounts[key]=({8:230,10:190,11:150,12:210})[id]??100;
  }
  await run(async db=>{
    for(let i=0;i<4;i++){
      const [[[{revision,document_json}]]]=await db.execute('CALL web_vote_read_v1(?)',[i]);
      const row=JSON.parse(document_json);
      row.award=awards[i];
      await db.execute('CALL web_vote_save_v1(?,?,?)',[i,String(revision),JSON.stringify(row)]);
    }
  });
  now+=2000;
  for(const [id,points] of [['8',230],['9',100],['10',190],['11',150],['12',210]]){
    const balance=await reconnect().balance(id);
    assert.equal(balance.balance,String(points));
    assert.equal(balance.award.kind,points===100?'gift':'opening');
    assert.equal(balance.award.points,points);
    assert.deepEqual(await readVoteCoinsResponse(Response.json(balance)),JSON.parse(JSON.stringify(balance)));
    assert.equal(balance.providers.filter(s=>s.nextVoteAt).length,id==='8'?1:0);
  }
  assert.equal((await reconnect().balance('65')).balance,'0');
  assert.equal((await reconnect().ranking('total')).entries.length,1);
  assert.equal((await reconnect().credit('8',first)).code,'already_recorded');
  assert.equal((await reconnect().credit('8',click('gtop100'))).code,'cooldown');
  const after=click('topg');
  assert.equal((await reconnect().credit('8',after)).balance,'231');
  assert.equal((await reconnect().credit('9',click())).balance,'101');
  assert.deepEqual((await reconnect().ranking('total')).entries.map(e=>e.score),['2','1']);
  await run(async db=>{
    for(let i=0;i<4;i++){
      const [[[{revision,document_json}]]]=await db.execute('CALL web_vote_read_v1(?)',[i]);
      const row=JSON.parse(document_json);
      row.award.openingGiftAt=now;
      await db.execute('CALL web_vote_save_v1(?,?,?)',[i,String(revision),JSON.stringify(row)]);
    }
  });
  for(const [id,points] of [['8',331],['9',101],['10',290],['11',250],['12',310],['65',0]]){
    const data=await readVoteCoinsResponse(Response.json(await reconnect().balance(id)));
    assert.equal(data.balance,String(points));
    assert.equal(!!data.award?.giftAt,points>=250);
  }
  assert.deepEqual((await reconnect().ranking('total')).entries.map(e=>e.score),['2','1']);
  const allowed=k=>k!==accountKey(8);
  const voterRanking=period=>reconnect().ranking(period,undefined,allowed);
  const top=await voterRanking('total');
  assert.equal(top.state,'partial');
  assert.equal(top.voteCoins,undefined);
  assert.deepEqual(top.entries.map(e=>e.score),['1']);
  assert.deepEqual((await voterRanking('2027-01')).entries,top.entries);
  assert.equal((await voterRanking('2026-12')).entries.length,0);
  blocked=false;
  now+=660000;
  assert.equal((await reconnect().balance('8')).balance,'331');
  assert.equal((await reconnect().balance('9')).balance,'102');
  assert.equal((await reconnect().credit('8',after)).code,'already_recorded');
  assert.deepEqual((await reconnect().ranking('total')).entries.map(e=>e.score),['3','2']);
  assert.equal((await reconnect().balance('12')).balance,'310');
  assert.deepEqual((await voterRanking('total')).entries.map(e=>e.score),['2']);
  for(const period of ['2026-12','2027-01']){
    assert.deepEqual((await voterRanking(period)).entries.map(e=>e.score),['1']);
  }
});

test('public credit rankings keep ten accounts including gifts, exclude GM and roll over at UTC midnight',async()=>{
  const issuedAt=Date.parse('2026-12-26T09:19:36Z'), january=Date.parse('2027-01-01T00:00:00Z');
  let time=january-1;
  const keys=Array.from({length:1195},(_,i)=>digest('blackout-web-v1:'+(i+1)).toString('hex'));
  const docs=votePaths.map(()=>({version:1,accounts:{},pendingArchive:true,queueSince:issuedAt-1000,
    award:{version:1,issuedAt,openingGiftAt:issuedAt+1000,amounts:{}}}));
  const shard=k=>docs[parseInt(k.slice(0,2),16)%4];
  keys.forEach((key,i)=>{shard(key).award.amounts[key]=[230,210,190,150][i]??100;});
  for(const [i,n] of [[0,41],[2,36],[4,41]]){
    const events=voteDirectory.slice(0,n).map(s=>[issuedAt+5000,s.key,randomUUID()]);
    if(i===2)events.unshift([issuedAt-1,'topg',randomUUID()]);
    events.push([january,'topg',randomUUID()]);
    shard(keys[i]).accounts[keys[i]]={alias:'VC-'+String(i).padStart(10,'0'), events};
  }
  const original=JSON.stringify(docs);
  const api=webLedger({read:async path=>({ledger:validateVoteLedger(docs[votePaths.indexOf(path)]),etag:'1'}),
    replace:async()=>assert.fail('read only')},()=>new Date(time));
  const resolve=async ranked=>{
    assert.ok(!ranked.some(row=>row.key===keys[0]));
    const profiles=new Map();
    for (const {key} of ranked){
      const id=keys.indexOf(key)+1;
      if(id!==5 && id<20)profiles.set(key,{guid:String(id),name:'Hero'+id,class_id:6});
    }
    return {source:'live',profiles};
  };
  const board=month=>api.ranking(month,resolve,key=>key!==keys[0],'credits');
  const before=await api.balance('5');
  const dec=await board('2026-12');
  assert.equal(dec.voteBasis,'credits');
  assert.equal(dec.entries.length,10);
  assert.deepEqual(dec.entries.map(e=>e.score),['326','310','250',...Array(7).fill('100')]);
  assert.deepEqual(dec.entries.map(e=>e.name),['Hero3','Hero2','Hero4',...Array.from({length:7},(_,i)=>'Hero'+(i+6))]);
  assert.deepEqual(await api.balance('5'),before);
  assert.deepEqual((await board('total')).entries,dec.entries);
  assert.equal((await board('2026-11')).entries.length,0);
  assert.ok(keys.every(key=>!JSON.stringify(dec).includes(key)));
  time=january;
  const jan=await board('2027-01'), total=await board('total');
  assert.deepEqual(jan.entries.map(e=>e.score),['1']);
  assert.deepEqual((await board('2026-12')).entries,dec.entries);
  assert.deepEqual(total.entries.map(e=>e.score),['327','310','250',...Array(7).fill('100')]);
  assert.equal((await api.balance('5')).balance,'142');
  for(const entry of total.entries)assert.equal(entry.score,(await api.balance(entry.guid)).balance);
  assert.equal(rankingPrize(total,new Date(time)),null);
  assert.equal(rankingPrize(dec,new Date(time)).winner,null);
  assert.equal(JSON.stringify(docs),original);
  delete docs[0].award;
  await assert.rejects(board('total'),{code:'invalid_ledger'});
});

test('December podium adds to existing wallets and lifetime credits, never to January votes',async()=>{
  const december=Date.UTC(2026,11,30), january=Date.UTC(2027,0,1);
  const keys=['1','2','3','4'].map(id=>digest('blackout-web-v1:'+id).toString('hex'));
  const docs=votePaths.map(()=>({version:1,accounts:{},award:{version:1,issuedAt:december,amounts:{}}}));
  const account=key=>docs[parseInt(key.slice(0,2),16)%4];
  for(const [i,key] of keys.entries()){
    const doc=account(key);doc.award.amounts[key]=100;
    const events=Array.from({length:399},(_,j)=>[december+j+1,'topg',randomUUID()]);
    events.push([january,'topg',randomUUID()]);
    doc.accounts[key]={alias:'VC-'+String(i+1).padStart(10,'0'),events};
  }
  const read=async path=>({ledger:docs[votePaths.indexOf(path)],etag:'1'});
  const api=webLedger({read,replace:async()=>assert.fail('read only')},()=>new Date(january+10));
  const roster=async rows=>({source:'live',profiles:new Map(rows.map(({key})=>{
    const id=String(keys.indexOf(key)+1);return [key,{guid:id,name:'Hero'+id,class_id:6}];
  }))});
  const board=async(period,basis='credits')=>Object.fromEntries((await api.ranking(period,roster,()=>true,basis)).entries.map(x=>[x.guid,Number(x.score)]));
  const starting=await board('total'), janBefore=await board('2027-01'), decBefore=await board('2026-12'), raw=await board('total','receipts');
  const mailbox={sent:75};
  const netBefore=applyMailReceipts(await api.balance('1'),mailbox).balance;
  assert.deepEqual(Object.values(starting),[500,500,500,500]);
  const before=await api.balance('1');
  await assert.rejects(api.credit('1',click('prize:2026-12:1')),{code:'invalid_request'});
  for(const [i,n] of [300,200,100].entries()){
    const events=account(keys[i]).accounts[keys[i]].events;
    for(let j=0;j<n;j++)events.push([january+1,'prize:2026-12:'+(i+1),randomUUID()]);
  }
  const expected={'1':800,'2':700,'3':600,'4':500};
  for(const key of keys)validateVoteLedger(account(key));
  assert.deepEqual(await board('total'),expected);
  assert.deepEqual(await board('2027-01'),janBefore);
  assert.deepEqual(await board('2026-12'),decBefore);
  assert.deepEqual(await board('total','receipts'),raw);
  for(const [id,n] of Object.entries(expected))assert.equal((await api.balance(id)).balance,String(n));
  assert.equal(Number(applyMailReceipts(await api.balance('1'),mailbox).balance)-Number(netBefore),300);
  assert.deepEqual(await board('total'),expected);
  const paid=await readVoteCoinsResponse(Response.json(await api.balance('1')));
  assert.deepEqual(paid.history,before.history);
  assert.deepEqual(paid.providers,before.providers);
  assert.deepEqual(paid.prize,{month:'2026-12',rank:1,points:300,at:new Date(january+1).toISOString()});
  const partial=structuredClone(account(keys[0]));
  const events=partial.accounts[keys[0]].events;
  events.pop();
  assert.throws(()=>validateVoteLedger(partial),{code:'invalid_ledger'});
  events.push(events.at(-1));
  assert.throws(()=>validateVoteLedger(partial),{code:'invalid_ledger'});
});

test('emptying the wallet never subtracts tokens from either Top 10 or from a closed month',async()=>{
  const midnight=Date.parse('2027-01-01T00:00:00Z');
  let time=midnight+86400000;
  const docs=votePaths.map(()=>({version:1,accounts:{},award:{version:1,issuedAt:midnight-86400000,amounts:{}}}));
  const profiles=new Map();
  for(let id=1;id<=12;id++){
    const key=digest('blackout-web-v1:'+id).toString('hex');
    const doc=docs[parseInt(key.slice(0,2),16)%4];
    doc.award.amounts[key]=100;
    const events=voteDirectory.slice(0,13-id).map((provider,i)=>[midnight+i,provider.key,randomUUID()]);
    events.unshift([midnight-1,'topg',randomUUID()]);
    doc.accounts[key]={alias:'VC-'+String(id).padStart(10,'0'),events};
    profiles.set(key,{guid:String(id),name:'Hero'+id,class_id:6});
  }
  const api=webLedger({
    read:async path=>({ledger:docs[votePaths.indexOf(path)],etag:'1'}),
    replace:async()=>assert.fail('standings and balance reads cannot edit credits'),
  },()=>new Date(time));
  const top=async month=>(await api.ranking(month,async()=>({source:'live',profiles}),()=>true,'credits')).entries;
  const scores=()=>Promise.all(['2026-12','2027-01','total'].map(top));
  const before=await scores();
  assert.ok(before.every(rows=>rows.length===10));
  assert.deepEqual(before.map(rows=>rows[0].score),['101','12','113']);
  const raw=await api.balance('1');
  const withdraw=sent=>applyMailReceipts(raw,{sent,characters:[],recent:[]});
  assert.equal(withdraw(12).balance,'101');
  const empty=withdraw(113);
  assert.equal(empty.balance,'0');
  assert.equal(raw.balance,'113');
  assert.deepEqual(latestSummary(empty,raw),empty);
  assert.throws(()=>withdraw(114),/mail_unavailable/);
  assert.deepEqual(await scores(),before);
  time=Date.parse('2027-02-01T00:00:00Z');
  assert.deepEqual(await top('2027-02'),[]);
  assert.deepEqual(await scores(),before);
});

test('receipt audits only count dated votes, independently of wallet gifts, openings and GM activity',async()=>{
  const issuedAt=Date.parse('2026-12-26T09:19:36Z');
  const january=Date.parse('2027-01-01T00:00:00Z');
  let time=january-1;
  const keys=Array.from({length:24},(_,i)=>digest('blackout-web-v1:'+(i+1)).toString('hex'));
  const docs=votePaths.map(()=>({version:1,accounts:{},pendingArchive:true,queueSince:issuedAt-1000,
    award:{version:1,issuedAt,openingGiftAt:issuedAt+1000,amounts:{}}}));
  const votes=(n,when)=>voteDirectory.slice(0,n).map(s=>[when,s.key,randomUUID()]);
  keys.forEach((key,i)=>{
    const doc=docs[parseInt(key.slice(0,2),16)%4];
    doc.award.amounts[key]=[230,210,190,150][i]??100;
    const dec=i===0?36:i===2?16:i>=4&&i<16?16-i:0;
    const jan=i===0?32:i===2?1:i===3?14:0;
    if(dec||jan)doc.accounts[key]={alias:'VC-'+String(i).padStart(10,'0'),
      events:[...votes(dec,january-1),...votes(jan,january)]};
  });
  const snapshot=JSON.stringify(docs);
  const api=webLedger({read:async path=>({ledger:validateVoteLedger(docs[votePaths.indexOf(path)]),etag:'1'}),
    replace:async()=>assert.fail('read only')},()=>new Date(time));
  const resolve=async ranked=>{
    const selected=ranked.map(row=>row.key);
    assert.ok(!selected.includes(keys[0]));
    assert.ok(!selected.includes(keys[1]));
    return {source:'live',profiles:new Map(selected.map(k=>{
      const id=keys.indexOf(k)+1;
      return [k,{name:'Hero'+id,guid:String(id),class_id:6}];
    }))};
  };
  const ranking=month=>api.ranking(month,resolve,k=>k!==keys[0]);
  const dec=await ranking('2026-12');
  assert.deepEqual(dec.entries.map(e=>e.score),['16','12','11','10','9','8','7','6','5','4']);
  assert.deepEqual((await ranking('total')).entries,dec.entries);
  time=january;
  const jan=await ranking('2027-01'), total=await ranking('total');
  assert.equal(jan.state,'ready');
  assert.equal(total.state,'partial');
  assert.deepEqual(jan.entries.map(e=>[e.guid,e.score]),[['4','14'],['3','1']]);
  assert.deepEqual(total.entries.map(e=>e.score),['17','14','12','11','10','9','8','7','6','5']);
  assert.deepEqual((await ranking('2026-12')).entries,dec.entries);
  assert.ok(keys.every(k=>!JSON.stringify(total).includes(k)));
  assert.equal(rankingPrize(total,new Date(time)),null);
  assert.equal(rankingPrize(dec,new Date(time)).winner,null);
  assert.equal(JSON.stringify(docs),snapshot);
});
test('partially restored shards do not give archived accounts a head start',async()=>{
  const {store,api,tick}=setup();
  await api.credit('42',click('gtop100'));
  await api.credit('42',click('topg'));
  const cut=new Date('2026-12-31T23:59:00Z').getTime();
  tick(120000);
  await api.credit('42',click('gametop'));
  const slot=digest('blackout-web-v1:42')[0]%4;
  const mixed=webLedger({async read(path) {
    const row=await store.read(path);
    if(path===votePaths[slot])row.ledger.archiveThrough=cut;
    else row.ledger.pendingArchive=true;
    return row;
  }},()=>new Date(cut+150000));
  assert.equal((await mixed.ranking('2026-12')).entries.length,0);
  assert.equal((await mixed.ranking('2027-01')).entries[0].score,'1');
  assert.equal((await mixed.ranking('total')).entries[0].score,'1');
  assert.equal((await api.ranking('total')).entries[0].score,'3');
});
test('an incomplete archive or a disconnected database cannot mint a coin or erase wallets',async()=>{
  const {store}=setup();
  const empty=fn=>fn({execute:async()=>[[[]]]});
  const offline=async()=>{throw Error('offline');};
  const archive={read:path=>path===votePaths[2]?offline():store.read(path)};
  const forbidden=async()=>assert.fail('unexpected write');
  const target=mysqlVoteStore(archive,votePaths,validateVoteLedger,empty,forbidden);
  await assert.rejects(webLedger(target).credit('22',click()),/offline/);
  const outage=mysqlVoteStore({read:forbidden},votePaths,validateVoteLedger,offline,forbidden);
  await assert.rejects(webLedger(outage).credit('22',click()),/offline/);
});
test('unexpected storage failures cannot claim a credit',async()=>{
  const {api,store}=setup();
  store.replace=async()=>{throw Error('offline');};
  await assert.rejects(api.credit('5',click()),/offline/);
  assert.equal((await api.balance('5')).balance,'0');
});
test('production web ledger requires a server-verified session, CSRF check and explicit store',async t=>{
  const vars=['BLACKOUT_VOTES_STORE_ID','VERCEL_ENV','VOTE_CLICKS_ENABLED'];
  const original=vars.map(k=>process.env[k]);
  t.after(()=>vars.forEach((k,i)=>{if(original[i]==null)delete process.env[k];else process.env[k]=original[i];}));
  process.env.BLACKOUT_VOTES_STORE_ID='store_test';
  process.env.VERCEL_ENV='preview';
  delete process.env.VOTE_CLICKS_ENABLED;
  assert.throws(configuredWebLedger,{code:'not_ready'});
  process.env.VERCEL_ENV='production';
  assert.ok(configuredWebLedger());
  const origin='https://blackout-wow.com', url=origin+'/api/vote-coins';
  const req=(host,token)=>new Request(url,{method:'POST',headers:{Origin:host,Authorization:token,'Content-Type':'application/json'},body:JSON.stringify(click())});
  t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:401}));
  assert.equal((await GET(new Request(url))).status,401);
  assert.equal((await POST(req(origin,'Bearer expired'))).status,401);
  assert.equal((await POST(req('https://other.example','Bearer expired'))).status,403);
  assert.equal((await POST(req(origin,''))).status,401);
  const routes = [await import('../src/app/api/voting/start/[provider]/route.ts'),
    await import('../src/app/api/voting/check/[provider]/route.ts')];
  for (const route of routes) {
    const ctx = { params:Promise.resolve({provider:'vtop100'}) };
    assert.equal((await route.POST(req(origin,'Bearer expired'),ctx)).status,401);
    assert.equal((await route.POST(req('https://other.example','Bearer expired'),ctx)).status,403);
    assert.equal((await route.POST(req(origin,''),ctx)).status,401);
  }
  process.env.VOTE_CLICKS_ENABLED='true';
  assert.throws(configuredWebLedger,{code:'not_ready'});
});

test('live SQL keeps player scores, gifts and timers independent from archive failures',async()=>{
  const {run,importCount}=mockSql();
  const queueSince=Date.parse('2026-12-26T08:11:35.563Z');
  const now=Date.parse('2027-01-10T00:00:00Z');
  let probes=0;
  const tasks=[];
  const archive={read:async()=>{probes++;throw Error('offline');}};
  const open=(reader=run)=>webLedger(mysqlVoteStore(archive,votePaths,validateVoteLedger,reader,run,
    ()=>now,{deferRecovery:task=>tasks.push(task)}),()=>new Date(now));
  await assert.rejects(open().balance('5'),{code:'not_ready'});
  const denied=async()=>{throw Object.assign(Error(),{code:'ER_PROCACCESS_DENIED_ERROR'});};
  await assert.rejects(open(denied).balance('5'),{code:'ER_PROCACCESS_DENIED_ERROR'});
  assert.equal(importCount(),0);
  const accounts=Array.from({length:50},(_,i)=>digest('blackout-web-v1:'+(i+1)).toString('hex'));
  const parts=votePaths.map((_,slot)=>JSON.stringify({version:1,queueSince,pendingArchive:true,accounts:{},
    award:{version:1,issuedAt:queueSince,amounts:Object.fromEntries(accounts.filter(
      key=>parseInt(key.slice(0,2),16)%4===slot).map(key=>[key,100]))}}));
  await run(db=>db.execute('CALL web_vote_import_v1(?,?,?,?)',parts));
  const api=open(), eligible=k=>k!==accounts[3];
  assert.equal((await api.balance('5')).balance,'100');
  await api.credit('4',click());
  assert.deepEqual((await api.ranking('total',undefined,eligible)).entries,[]);
  const request=click();
  const paid=await api.credit('5',request);
  assert.equal(paid.balance,'101');
  assert.equal(paid.credited,true);
  assert.equal((await open().credit('5',request)).code,'already_recorded');
  assert.equal((await open().credit('5',click())).code,'cooldown');
  const board=await api.ranking('2027-01',undefined,eligible);
  assert.equal(board.state,'ready');
  assert.equal(board.voteArchivePending,undefined);
  assert.deepEqual(board.entries.map(e=>e.score),['1']);
  const old=await api.ranking('2026-12',undefined,eligible);
  assert.equal(old.voteCoverageStart,new Date(queueSince).toISOString());
  assert.equal(old.state,'partial');
  assert.equal(rankingPrize(old,new Date(now)).winner,null);
  const all=await api.ranking('total',undefined,eligible);
  assert.equal(all.state,'partial');
  assert.deepEqual(all.entries,board.entries);
  assert.equal(tasks.length,1);
  assert.equal(probes,0);
  await tasks[0]();
  assert.equal(probes,1);
  assert.equal((await open().balance('5')).balance,'101');
  assert.equal(tasks.length,1);
});
test('a paused directory cannot block recovery of previously queued coins',async()=>{
  const {store,api}=setup();
  const first=await api.credit('42',click('topg'));
  const after=Date.parse(first.serverNow)+60000;
  const {run}=mockSql();
  const queue=[];
  for(const path of votePaths){
    const {ledger}=await store.read(path);
    ledger.pendingArchive=true;
    ledger.queueSince=after;
    for(const wallet of Object.values(ledger.accounts)){
      wallet.events=[[after,'topmmo',randomUUID()],[after+1000,'gameservertop',randomUUID()],[after+2000,'voterank',randomUUID()],[after+3000,'silkroadtop',randomUUID()]];
    }
    queue.push(JSON.stringify(ledger));
  }
  await run(db=>db.execute('CALL web_vote_import_v1(?,?,?,?)',queue));
  const now=Date.parse('2027-02-01T00:00:00Z');
  const open=()=>webLedger(mysqlVoteStore(store,votePaths,validateVoteLedger,run,run,()=>now),()=>new Date(now));
  const wallet=await open().balance('42');
  assert.equal(wallet.balance,'5');
  assert.deepEqual(wallet.history.map(r=>r.provider),['SilkroadTopServers','VoteRank','GameServerTop','TopMMO.online','TopG']);
  assert.equal((await open().balance('42')).balance,'5');
  assert.equal((await open().ranking('total')).entries[0].score,'5');
});
