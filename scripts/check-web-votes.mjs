import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { digest, verifyPostback, verifyGameTop, verifyGTop100, parseProviderConfig } from '../src/lib/voting/protocol.ts';
import { rankingEligibility } from '../src/lib/rankings/eligibility.ts';
import { voterCharacters, matchFirstCharacters } from '../src/lib/rankings/voter-characters.ts';
import { webLedger, configuredWebLedger, writeVersion } from '../src/lib/voting/web-ledger.ts';
import { readVoteCoinsResponse } from '../src/lib/voting/use-vote-coins.ts';
import { voteDirectory } from '../src/lib/voting/directory.ts';
import { GET, POST } from '../src/app/api/vote-coins/route.ts';
import { GET as ranking } from '../src/app/api/rankings/route.ts';
import { verifyVoteAccounting } from './verify-vote-accounting.mjs';

const click = (provider='topg') => ({ provider, requestId:randomUUID() });
test('conditional writes use a matching strong version and reject stale weak reads',async()=>{
  const unexpected = async()=>{ throw Error('unexpected metadata lookup'); };
  assert.equal(await writeVersion('"one"',unexpected),'"one"');
  assert.equal(await writeVersion('W/"one"',async()=>({etag:'"one"'})),'"one"');
  assert.equal(await writeVersion('W/"one"',async()=>({etag:'"newer"'})),null);
  assert.equal(await writeVersion('W/"one"',async()=>({etag:'W/"one"'})),null);
  assert.equal(await writeVersion('W/"one"',async()=>({etag:''})),null);
  await assert.rejects(writeVersion('',unexpected),{code:'invalid_ledger'});
});
const configs = Object.fromEntries(voteDirectory.map(({key}) => [key, { key, voteUrl:"https://example.invalid/?p={token}" }]));
async function pending(api, account, provider="topg") {
  const started = await api.start(account, provider);
  assert.equal(started.credited, false);
  assert.equal(started.providers.find(p=>p.key===provider).nextVoteAt,null);
  const token = new URL(started.url).searchParams.get("p");
  return {token, eventId: token, votedAt: null};
}
async function verified(api, account, {provider}) {
  try {
    const result = await api.confirm(provider,await pending(api,account,provider));
    return {...await api.balance(account),...result};
  } catch (e) {
    if (e.code!=="cooldown") throw e;
    return {...await api.balance(account),code:e.code,credited:false};
  }
}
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
  return { api:webLedger(store,()=>new Date(time),configs), store, tick:ms=>{time+=ms;} };
}
test('XtremeTop100 and X100Top have independent 12-hour timers and share one account balance',async()=>{
  const {api,tick}=setup();
  await verified(api,"1",click("x100top"));
  tick(60000);
  const receipt=await verified(api,"1",click("xtremetop100"));
  assert.equal(receipt.balance,"2");
  assert.equal(receipt.history[0].provider,"XtremeTop100");
  tick(12*3600000-60000);
  assert.equal((await verified(api,"1",click("xtremetop100"))).code,"cooldown");
  assert.equal((await verified(api,"1",click("x100top"))).balance,"3");
  tick(60000);
  assert.equal((await verified(api,"1",click("xtremetop100"))).balance,"4");
  assert.equal((await api.balance("2")).balance,"0");
});
test('prebuild checks every month without writing and catches duplicated receipts or misplaced wallets',async()=>{
  const {api,store,tick}=setup();
  for(let i=1;i<=13;i++)await verified(api,String(i),click());
  tick(120000);
  await verified(api,'1',click('gtop100'));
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
test('no directory credits a click, an unmatched callback or an expired attempt',async()=>{
  const {store,api,tick}=setup();
  const off=webLedger(store,undefined,{});
  for (const {key} of voteDirectory) {
    await assert.rejects(off.start("1",key),{code:"provider_unavailable"});
    if(key==="gamestop200")continue;
    const a=await pending(api,"1",key);
    assert.deepEqual(await pending(api,"1",key),a);
    assert.equal((await api.balance("1")).balance,"0");
    assert.equal((await api.ranking("total")).entries.length,0);
    await assert.rejects(api.confirm(key==="topg"?"gametop":"topg",a),{code:"unknown_vote"});
    tick(1800000);
    await assert.rejects(api.confirm(key,a),{code:"expired_vote"});
  }
  assert.equal((await api.balance("1")).balance,"0");
});
test('concurrent callbacks award only the initiating wallet and share one cooldown',async()=>{
  const {api,store}=setup(), other=webLedger(store,()=>new Date('2026-12-31T23:59:00Z'),configs);
  const [a,b]=await Promise.all([pending(api,"1"),pending(other,"1")]);
  assert.equal(a.token,b.token);
  const raced=await Promise.all([api.confirm('topg',a),other.confirm('topg',b)]);
  assert.deepEqual(raced.map(r=>r.code).sort(),['already_recorded','credited']);
  const receipt=await readVoteCoinsResponse(Response.json(await api.balance("1")));
  assert.equal(receipt.balance,"1");
  assert.equal(receipt.providers.find(site=>site.key==="topg").nextVoteAt,'2027-01-01T05:59:00.000Z');
  assert.equal(JSON.stringify(receipt).includes(a.token),false);
  assert.equal((await api.balance("2")).balance,"0");
  await assert.rejects(api.start("1","topg"),{code:"cooldown"});
});
test("GameTop event ids cannot credit two accounts even in separate shards",async()=>{
  const {api}=setup();
  const a=await pending(api,"1","gametop"), b=await pending(api,"2","gametop");
  const config={serverId:"55",secret:randomUUID()};
  const now=Date.parse("2026-12-31T23:59:00Z");
  const proof=({token})=>verifyGameTop(config,{secret:config.secret,event:"vote",server_id:55,username:token,timestamp:new Date(now).toISOString()},"shared-1",now);
  const result=await Promise.allSettled([api.confirm("gametop",proof(a)),api.confirm("gametop",proof(b))]);
  assert.equal(result.filter(r=>r.status==="fulfilled").length,1);
  assert.equal(result.find(r=>r.status==="rejected").reason.code,"duplicate_vote");
});
test("TopG and GTop100 need separate receipts for both Blackout votes",async()=>{
  const {store}=setup();
  const providers=parseProviderConfig(JSON.stringify({
    topg:{secret:randomUUID(),voteUrl:"https://www.topg.org/wow-private-servers/server-686666-{token}#vote"},
    gtop100:{secret:randomUUID(),voteUrl:"https://gtop100.com/World-of-Warcraft/server-106096?vote=1&pingUsername={token}"},
  }));
  const api=webLedger(store,undefined,providers);
  const a=await api.start("1","topg"),b=await api.start("1","gtop100");
  const p_resp=new URL(a.url).pathname.split("-").pop();
  const pingUsername=new URL(b.url).searchParams.get("pingUsername");
  assert.notEqual(p_resp,pingUsername);
  assert.equal((await api.balance("1")).balance,"0");
  const first=verifyPostback(providers.topg,new URLSearchParams({p_resp,key:providers.topg.secret,ip:"203.0.113.1"}));
  const second=verifyGTop100(providers.gtop100,new URLSearchParams({Successful:"0",pingUsername,pingbackkey:providers.gtop100.secret}));
  await assert.rejects(api.confirm("gtop100",first),{code:"unknown_vote"});
  assert.equal((await api.confirm("topg",first)).credited,true);
  assert.equal((await api.confirm("topg",first)).credited,false);
  assert.equal((await api.balance("1")).balance,"1");
  assert.equal((await api.confirm("gtop100",second)).credited,true);
  const wallet=await api.balance("1");
  assert.equal(wallet.balance,"2");
  assert.deepEqual(wallet.history.map(row=>row.provider),["GTop100","TopG"]);
  assert.equal((await api.balance("2")).balance,"0");
});
test("XtremeTop100 and GTop100 only accept their own authenticated success format", async()=>{
  const {api}=setup();
  const secret=randomUUID();
  const config=parseProviderConfig(JSON.stringify({
    xtremetop100:{secret,voteUrl:"https://www.xtremetop100.com/in.php?site=1132379044&postback={token}"},
    gtop100:{secret:randomUUID(),voteUrl:"https://gtop100.com/World-of-Warcraft/server-106096?vote=1&pingUsername={token}"},
  }));
  const {token}=await pending(api,"1","xtremetop100");
  const response=change=>verifyPostback(config.xtremetop100,new URLSearchParams({custom:token,key:secret,...change}));
  assert.throws(()=>response({key:"bad"}),{code:"invalid_confirmation"});
  assert.throws(()=>response({success:"false"}));
  assert.equal(response({test:"1"}),null);
  assert.equal((await api.balance("1")).balance,"0");
  assert.equal((await api.confirm("xtremetop100",response())).credited,true);
  const second=await pending(api,"1","gtop100");
  const ping=Successful=>verifyGTop100(config.gtop100,new URLSearchParams({Successful,pingbackkey:config.gtop100.secret,pingUsername:second.token}));
  assert.equal(ping("1"),null);
  assert.equal(ping(""),null);
  assert.equal((await api.confirm("gtop100",ping("0"))).credited,true);
  assert.equal((await api.balance("1")).balance,"2");
});
test("GamesTop200 requires a recent server-side vote from the same network on listing 937",async t=>{
  const {api,tick}=setup();
  const ip="203.0.113.7", network=digest("gamestop200:937:"+ip).toString("hex");
  let rows=[];
  t.mock.method(globalThis,"fetch",async(url,options)=>{
    assert.equal(url,"https://www.gamestop200.com/api/get_votes/937/100");
    assert.equal(options.redirect,"error");
    return Response.json(rows);
  });
  const result=await api.start("1","gamestop200",network);
  assert.equal(result.balance,"0");
  assert.ok(result.providers.find(s=>s.key==="gamestop200").pendingUntil);
  assert.ok(!JSON.stringify(result).includes(network));
  await assert.rejects(api.start("2","gamestop200",network),{code:"network_pending"});
  await assert.rejects(api.checkGamesTop("1","different"),{code:"unknown_vote"});
  tick(5000);
  const valid={id_site:"937",ip_address:ip,date:"2026-12-31 20:59:03"};
  rows=[{...valid,id_site:938},{...valid,ip_address:"203.0.113.99"},{...valid,date:"2026-12-31 20:59:00"},{...valid,date:"2027-01-01 02:01:05"}];
  assert.equal((await api.checkGamesTop("1",network)).balance,"0");
  rows.push(valid);
  assert.equal((await api.checkGamesTop("1",network)).balance,"1");
  await assert.rejects(api.checkGamesTop("1",network),{code:"unknown_vote"});
  assert.equal((await api.balance("2")).balance,"0");
});
test('month transitions keep the account balance and rank ten distinct anonymous aliases',async()=>{
  const {api,tick}=setup();
  for(let n=1;n<=13;n++) await verified(api,String(n),click());
  const current=await verified(api,'3',click('privateserverhub'));
  tick(60000);
  assert.equal((await verified(api,'3',click('privateserverhub'))).balance,'3');
  assert.equal((await verified(api,'3',click())).code,'cooldown');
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
  await verified(api,'4',click());
  tick(1);
  await verified(api,'4',click('privateserverhub'));
  tick(1000);
  await verified(api,'4',click('gtop100'));
  tick(-1000);
  assert.equal((await api.ranking('2026-11')).entries[0].score,'1');
  assert.equal((await api.ranking('2026-12')).entries[0].score,'1');
  assert.equal((await api.ranking('total')).entries[0].score,'2');
  tick(1000);
  assert.equal((await api.ranking('2026-12')).entries[0].score,'2');
  assert.equal((await api.balance('4')).balance,'3');
});
test('history is bounded but old retries never credit again',async()=>{
  const {api,tick}=setup(), first=await pending(api,"9");
  await api.confirm("topg",first);
  for(let i=0;i<21;i++){tick(6*3600000);await verified(api,'9',click());}
  tick(6*3600000);
  const result={...await api.balance("9"),...await api.confirm("topg",first)};
  assert.equal(result.code,'already_recorded');
  assert.equal(result.balance,'22');
  assert.equal(result.history.length,20);
  assert.equal(result.history[0].id,'22');
});

test('omitting a staff wallet promotes the next player without losing personal votes or cooldown',async()=>{
  const {api}=setup();
  for(let i=1;i<=11;i++)await verified(api,String(i),click());
  const owner=await verified(api,'4',click('privateserverhub'));
  const key=digest('blackout-web-v1:4').toString('hex');
  const codes=['check','wallet:'+key].map(t=>digest('blackout-omit-v1:test:'+t).toString('hex').slice(0,24));
  const allowed=rankingEligibility('test',codes);
  const board=await api.ranking('2026-12',async keys=>{
    assert.equal(keys.length,10);
    assert.ok(!keys.includes(key));
    throw Error('offline');
  },allowed.wallet);
  assert.equal(board.entries.length,10);
  assert.ok(board.entries.every((e,i)=>e.score==='1' && e.rank===i+1 && e.name!==owner.alias));
  assert.equal((await api.balance('4')).balance,'2');
  assert.equal((await verified(api,'4',click())).code,'cooldown');
  assert.ok(!JSON.stringify(board).includes(key));
});
test('only ten wallets are looked up, links keep their score and never expose account keys',async()=>{
  const {api}=setup();
  for(let i=1;i<=13;i++)await verified(api,String(i),click());
  const user=await verified(api,'4',click('privateserverhub'));
  const key=digest('blackout-web-v1:4').toString('hex');
  const aliasOnly=await api.ranking('2026-12');
  let lookup;
  const board=await api.ranking('2026-12',async keys=>{
    lookup=keys;
    return {source:'live',profiles:new Map([[key,{name:'Shàdow',guid:'142',class_id:6}]])};
  });
  assert.equal(lookup.length,10);
  assert.equal(lookup[0],key);
  assert.equal(board.voterRoster,'live');
  assert.deepEqual(board.entries[0],{rank:1,name:'Shàdow',alias:user.alias,guid:'142',classId:6,score:'2'});
  assert.deepEqual(board.entries.slice(1),aliasOnly.entries.slice(1));
  assert.ok(lookup.every(k=>!JSON.stringify(board).includes(k)));
  const offline=await api.ranking('2026-12',async()=>{throw Error('offline')});
  assert.equal(offline.voterRoster,'unavailable');
  assert.deepEqual(offline.entries,aliasOnly.entries);
  assert.equal((await api.balance('4')).balance,'2');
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
  const {profiles,source}=await voterCharacters([key],db);
  assert.equal(source,'live');
  assert.deepEqual(profiles.get(key),row);
  await assert.rejects(voterCharacters(['not-a-key'],db),/invalid_roster_lookup/);
  await assert.rejects(voterCharacters(Array(11).fill(key),db),/invalid_roster_lookup/);
  assert.equal(calls,2);
});
test('unexpected storage failures cannot claim a credit',async()=>{
  const {api,store}=setup();
  store.replace=async()=>{throw Error('offline');};
  await assert.rejects(verified(api,'5',click()),/offline/);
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
  const retired=await POST(req(origin,'Bearer expired'));
  assert.equal(retired.status,410);
  assert.equal((await retired.json()).credited,false);
  assert.equal((await POST(req('https://other.example','Bearer expired'))).status,403);
  assert.equal((await ranking(new Request(origin+'/api/rankings?category=votes'))).status,401);
  assert.equal((await ranking(new Request(origin+'/api/rankings?category=votes&scope=total'))).status,401);
  process.env.VOTE_CLICKS_ENABLED='true';
  assert.throws(configuredWebLedger,{code:'not_ready'});
});

test("all eleven sites keep distinct verification policies and fail closed",async()=>{
  const {store}=setup(), api=webLedger(store,undefined,{});
  const {connectionOptions}=await import("../src/lib/voting/connection-options.ts");
  const {verifyIndex,verifyTopServer}=await import("../src/lib/voting/protocol.ts");
  const rows=await api.connections();
  assert.equal(rows.length,11);
  const credentials={};
  for (const {key} of voteDirectory) {
    const mode=connectionOptions[key].mode;
    const secret=credentials[key]=digest(randomUUID()).toString("hex");
    const prepare={key,action:"prepare",secret,serverId:"456"};
    if (["api","signed","support"].includes(mode)) {
      await assert.rejects(api.configure("1",prepare),{code:"provider_unavailable"});
      continue;
    }
    const result=await api.configure("1",prepare);
    assert.equal(result.find(s=>s.key===key).status,"pilot");
    assert.ok(!JSON.stringify(result).includes(secret));
    assert.ok(!JSON.stringify(await store.read("votes/v1/0.json")).includes(secret));
    await assert.rejects(api.configure("1",prepare),{code:"stale"});
    await assert.rejects(api.start("2",key),{code:"provider_unavailable"});
    const started=await api.start("1",key);
    assert.equal(started.credited,false);
    assert.equal(started.balance,String(Object.keys(credentials).filter(k=>["key","listing","url"].includes(connectionOptions[k].mode)).length-1));
    assert.ok(!JSON.stringify(started).includes(secret));
    const cfg=await api.callbackConfig(key);
    const token=started.url.match(/[0-3][a-f0-9]{23}/)[0];
    assert.equal(started.url,cfg.voteUrl.replace("{token}",token));
    assert.equal((await api.connections()).find(s=>s.key===key).status,"pilot");
    let proof;
    if (cfg.mode==="gtop100") {
      proof=verifyGTop100(cfg,new URLSearchParams({pingbackkey:secret,Successful:"0",pingUsername:token}));
    } else if (cfg.mode==="psi") {
      proof=verifyIndex(cfg,new URLSearchParams({status:"success",userid:token,site_id:"456",vote_id:"123"}),"Bearer "+secret);
    } else if(cfg.mode==="topserver") {
      proof=verifyTopServer(cfg,new URLSearchParams({key:secret,reward:token}));
    } else if(cfg.mode==="gametop") {
      proof=verifyGameTop(cfg,{event:"vote",server_id:456,username:token,secret,timestamp:new Date().toISOString()},"event1");
    } else {
      const field=key==="xtremetop100"?"custom":"p_resp";
      assert.throws(()=>verifyPostback(cfg,new URLSearchParams({key:cfg.secretHash,[field]:token})),{code:"invalid_confirmation"});
      proof=verifyPostback(cfg,new URLSearchParams({key:secret,[field]:token}));
    }
    await assert.rejects(api.confirm(key,proof,randomUUID()),{code:"unknown_vote"});
    assert.equal((await api.confirm(key,proof,cfg.generation)).credited,true);
    assert.equal((await api.confirm(key,proof,cfg.generation)).credited,false);
    assert.equal((await api.connections()).find(s=>s.key===key).status,"live");
    assert.equal((await api.balance("2")).providers.find(s=>s.key===key).verifiable,true);
    await assert.rejects(api.start("1",key),{code:"cooldown"});
  }
  assert.equal((await api.balance("1")).balance,"8");
  assert.equal((await api.balance("2")).balance,"0");
  assert.equal((await api.balance("2")).providers.find(s=>s.key==="privateserverhub").verifiable,false);
  const old=await api.callbackConfig("topg");
  await api.configure("1",{key:"topg",generation:old.generation,action:"remove"});
  await assert.rejects(api.callbackConfig("topg"),{code:"provider_unavailable"});
  assert.equal((await api.balance("1")).balance,"8");
  await assert.rejects(api.configure("1",{key:"topg",action:"prepare",secret:credentials.epictop100}),{code:"duplicate_key"});
  await verifyVoteAccounting(store);
});

test("GTop100 authenticated batches isolate failed, unmatched and duplicated votes",async()=>{
  const {verifyGTopBatch,validProviders}=await import("../src/lib/voting/protocol.ts");
  const secret=randomUUID();
  const valid=validProviders(JSON.stringify({topg:{secret:"invalid"},gtop100:{secret,
    voteUrl:"https://gtop100.com/World-of-Warcraft/server-106096?vote=1&pingUsername={token}"}}));
  assert.deepEqual(Object.keys(valid),["gtop100"]);
  const {store}=setup(),api=webLedger(store,undefined,valid);
  const start=async account=>new URL((await api.start(account,"gtop100")).url).searchParams.get("pingUsername");
  const a=await start("1"),b=await start("2");
  const row=(pb_id,pb_name,success=0)=>[{pb_id},{success},{pb_name}];
  const body={siteid:106096,pingbackkey:secret,Common:[row(1,a),row(2,b,1),row(3,"visitor"),row(4,b,"0"),row(1,a),[...row(5,b),{success:0}]]};
  const parse=overrides=>verifyGTopBatch(valid.gtop100,{...body,...overrides});
  assert.throws(()=>parse({pingbackkey:"bad"}),{code:"invalid_confirmation"});
  assert.throws(()=>parse({siteid:999}),{code:"invalid_vote"});
  assert.throws(()=>parse({Common:Array(51).fill(row(1,a))}),{code:"invalid_vote"});
  assert.deepEqual(parse({test:true}),[]);
  const proofs=parse({});
  assert.equal(proofs.length,3);
  assert.deepEqual(proofs.map(p=>p.eventId),["pb:1","pb:4","pb:1"]);
  for(const proof of proofs)await api.confirm("gtop100",proof);
  for (const account of ["1","2"]) assert.equal((await api.balance(account)).balance,"1");
});

test("only the owner's authenticated session can change verification settings",async t=>{
  const {GET,POST}=await import("../src/app/api/voting/connections/route.ts");
  const origin="https://blackout-wow.com",url=origin+"/api/voting/connections";
  const request=o=>new Request(url,{method:"POST",headers:{authorization:"Bearer test",origin:o,"content-type":"application/json"},
    body:JSON.stringify({username:"owner",key:"topg",action:"prepare",secret:"a".repeat(64)})});
  t.mock.method(globalThis,"fetch",async()=>Response.json({accountId:7,username:"player"}));
  assert.equal((await GET(new Request(url))).status,401);
  assert.equal((await GET(request(origin))).status,403);
  assert.equal((await POST(request(origin))).status,403);
  assert.equal((await POST(request("https://example.invalid"))).status,403);
});

test("X100Top free API uses only the pending reference and a fresh server vote",async t=>{
  const {x100Polling}=await import("../src/lib/voting/x100top.ts");
  const secret=randomUUID(),{store}=setup();
  let time=Date.now();
  const api=webLedger(store,()=>new Date(time),{x100top:x100Polling(secret)});
  const started=await api.start("3","x100top");
  assert.ok(!JSON.stringify(started).includes(secret));
  const token=new URL(started.url).searchParams.get("user");
  let value={voted:false};
  t.mock.method(globalThis,"fetch",async(url,options)=>{
    assert.equal(url.origin,"https://x100top.com");
    assert.equal(url.searchParams.get("user"),token);
    assert.equal(url.searchParams.get("key"),secret);
    assert.equal(url.searchParams.has("ip"),false);
    assert.equal(options.redirect,"error");return Response.json(value);
  });
  assert.equal((await api.checkX100("3")).balance,"0");
  value={voted:true,voted_at:new Date(time-2000).toISOString()};
  assert.equal((await api.checkX100("3")).balance,"0");
  time+=6000;
  value={voted:true,voted_at:new Date(time-1000).toISOString()};
  assert.equal((await api.checkX100("3")).balance,"1");
  await assert.rejects(api.checkX100("3"),{code:"unknown_vote"});
  assert.equal((await api.balance("3")).balance,"1");
});
