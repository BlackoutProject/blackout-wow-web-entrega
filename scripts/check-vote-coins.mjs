import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {parseClick} from '../src/lib/voting/clicks.ts';
import {voteDirectory} from '../src/lib/voting/directory.ts';
import {isSameRequestOrigin} from '../src/lib/voting/request-origin.ts';
import {nextVoteTime} from '../src/lib/voting/cooldowns.ts';
import {latestSummary,readVoteCoinsResponse,recordVoteClick} from '../src/lib/voting/use-vote-coins.ts';
import {webLedger} from '../src/lib/voting/web-ledger.ts';

function isolatedWallet() {
  let ledger = {version:1, accounts:{}};
  return webLedger({
    async read() { return {ledger:structuredClone(ledger), etag:"isolated"}; },
    async replace(path, next) { ledger=next; return true; },
  });
}

test('a failed wallet read does not gate the first click and a lost receipt cannot double credit', async t=>{
  const ledger=isolatedWallet(), requests=[];
  t.mock.method(globalThis,'fetch',async (path,options)=>{
    assert.equal(path,'/api/vote-coins');
    assert.equal(options.method,'POST');
    assert.equal(options.headers.Authorization,'Bearer test');
    requests.push(options.body);
    const data=await ledger.credit("11",JSON.parse(options.body));
    if(requests.length===1)throw new TypeError("response lost");
    return Response.json(data);
  });
  const receipt=await recordVoteClick('test','topg',randomUUID(),new AbortController().signal);
  assert.equal(receipt.balance,'1');
  assert.equal(receipt.history.length,1);
  assert.equal(requests.length,2);
  assert.equal(requests[0],requests[1]);
  assert.equal(receipt.providers.filter(p=>p.nextVoteAt).length,1);
  assert.equal((await ledger.balance("12")).balance,'0');
});

test('a click during a slow refresh obeys the server cooldown and never retries a refused session',async t=>{
  const ledger=isolatedWallet();
  await ledger.credit("11",{provider:'topg',requestId:randomUUID()});
  const fetch=t.mock.method(globalThis,'fetch',async (path,options)=>{
    if(options.headers.Authorization!=='Bearer test')return new Response(null,{status:401});
    const data=await ledger.credit("11",JSON.parse(options.body));
    return Response.json(data,{status:data.code==='cooldown'?409:200});
  });
  const click=token=>recordVoteClick(token,'topg',randomUUID(),new AbortController().signal);
  await assert.rejects(click('test'),error=>{
    assert.equal(error.message,'cooldown');
    assert.equal(error.summary.balance,'1');
    assert.ok(error.summary.providers.find(p=>p.key==='topg').nextVoteAt);
    return true;
  });
  await assert.rejects(click('expired'),/session_expired/);
  assert.equal(fetch.mock.callCount(),2);
});

test('VTOP100 still requires verification when the other sites award clicks',async()=>{
  const {POST}=await import('../src/app/api/vote-coins/route.ts');
  const response=await POST(new Request('https://blackout-wow.com/api/vote-coins',{method:"POST",
    headers:{origin:"https://blackout-wow.com","Content-Type":"application/json"},
    body:JSON.stringify({provider:'vtop100',requestId:randomUUID()})}));
  assert.equal(response.status,409);
  assert.deepEqual(await response.json(),{code:"confirmation_required"});
});

test('a verification request never retries a refused session or supplies an account or verdict',async t=>{
  const {verifyAttempt}=await import('../src/lib/voting/use-vote-coins.ts');
  const site=voteDirectory.find(s=>s.key==='vtop100');
  const attempt='1712345678901.'+'a'.repeat(36);
  const fetch=t.mock.method(globalThis,'fetch',async(path,options)=>{
    assert.equal(path,'/api/voting/check/vtop100');
    assert.equal(options.headers.Authorization,'Bearer expired');
    assert.deepEqual(JSON.parse(options.body),{attempt});
    return new Response(null,{status:401});
  });
  await assert.rejects(verifyAttempt('expired',site,attempt,new AbortController().signal),/session_expired/);
  assert.equal(fetch.mock.callCount(),1);
});

test('an earlier response cannot remove a coin or restore a timer after another directory responds',async()=>{
  const ledger=isolatedWallet();
  const empty=await ledger.balance("11");
  const first=await ledger.credit("11",{provider:'topg',requestId:randomUUID()});
  const second=await ledger.credit("11",{provider:'gametop',requestId:randomUUID()});
  const reset={...second,serverNow:'2099-01-01T00:00:00Z',providers:second.providers.map(p=>({...p,nextVoteAt:null}))};
  assert.equal(latestSummary(null,empty),empty);
  assert.equal(latestSummary(first,second),second);
  assert.equal(latestSummary(second,first),second);
  assert.equal(latestSummary(second,empty),second);
  assert.equal(latestSummary(reset,second),reset);
});

test('a permission outage preserves the credit log but never offers that total for delivery',async()=>{
  const {walletDisplay}=await import('../src/lib/voting/wallet-copy.ts');
  const wallet=await isolatedWallet().balance("11");
  const received={...wallet,alias:'VC-TEST',balance:'350',receivedOnly:true,serverNow:'2026-03-05T00:01:00Z'};
  const active={...wallet,balance:'300',mailbox:{sent:50,characters:[],recent:[]},serverNow:'2026-03-05T00:02:00Z'};
  assert.deepEqual(await readVoteCoinsResponse(Response.json(received)),received);
  assert.equal(walletDisplay(received,'es').label,'Total recibido');
  assert.equal(latestSummary(received,active),active);
  assert.equal(latestSummary(active,received),active);
  await assert.rejects(readVoteCoinsResponse(Response.json({...active,receivedOnly:true})));
});

test('a late reply cannot put spent tokens back, even after a refresh or a new vote',async()=>{
  const original=await isolatedWallet().balance("11");
  const before={...original,alias:'VC-TEST',balance:'330',award:{kind:'opening',points:230,at:original.serverNow,giftAt:original.serverNow}};
  const spent={...before,balance:'0',mailbox:{sent:330,characters:[],recent:[]}};
  const next={...spent,balance:'1'};
  assert.deepEqual(await readVoteCoinsResponse(Response.json(spent)),spent);
  assert.equal(latestSummary(before,spent),spent);
  assert.equal(latestSummary(spent,{...before,serverNow:'2099-01-01T00:00:00Z'}),spent);
  assert.equal(latestSummary(spent,next),next);
  assert.equal(latestSummary(next,spent),next);
  for (const sent of [-1,329,0.5,null,"330"])
    await assert.rejects(readVoteCoinsResponse(Response.json({...spent,mailbox:{...spent.mailbox,sent}})));
});

test('provider timers use the elapsed time since the last credit',()=>{
 const last=new Date('2026-12-12T10:15:30Z');
 for(const [key,hours] of Object.entries({topg:6,gtop100:24,gametop:12,ggserverlist:24,gamestop200:12,epictop100:12,x100top:12,topserver:12,privateserverindex:12,xtremetop100:12}))
  assert.equal(nextVoteTime(key,last).getTime()-last.getTime(),hours*3600000);
});

test('client rejects missing or duplicate cooldown state and accepts authoritative conflict state',async()=>{
 const valid={balance:'1',history:[],serverNow:'2026-12-12T10:00:00Z',providers:voteDirectory.map(p=>({key:p.key,nextVoteAt:null}))};
 assert.deepEqual(await readVoteCoinsResponse(Response.json(valid)),valid);
 for(const invalid of [{...valid,serverNow:'bad'},{...valid,providers:[]},{...valid,providers:[valid.providers[0],...valid.providers.slice(0,-1)]},{...valid,providers:valid.providers.map(p=>({...p,nextVoteAt:'bad'}))}])
  await assert.rejects(readVoteCoinsResponse(Response.json(invalid)));
 const conflict={...valid,code:'cooldown',providers:valid.providers.map(p=>({...p,nextVoteAt:p.key==='topg'?'2026-12-12T16:00:00Z':null}))};
 await assert.rejects(readVoteCoinsResponse(Response.json(conflict,{status:409})),error=>error.message==='cooldown'&&error.summary.balance==='1');
});

test('voting order leads with the main WoW directories and keeps niche lists last',()=>{
  const keys=voteDirectory.map(site=>site.key);
  assert.deepEqual(keys.slice(0,8),[
    'xtremetop100','gtop100','topg','rulocus',
    'serveurprive','x100top','warperia','topforge',
  ]);
  assert.deepEqual(keys.slice(-3),['etopgames','rankmu','mutop100']);
});
test('every configured directory has a unique key and an HTTPS destination',()=>{
  assert.equal(voteDirectory.length,43);
  assert.equal(voteDirectory.find(site=>site.key==="toppsarena")?.listing,"https://toppsarena.com/servers/blackoutwow-255-9e5218");
  assert.throws(()=>parseClick({provider:'silkroadtop',requestId:randomUUID()}),{code:'invalid_request'});
  assert.ok(voteDirectory.every(site => ![site.listing,site.url].some(url => new URL(url).hostname.endsWith("voterank.net"))));
  assert.throws(()=>parseClick({provider:'voterank',requestId:randomUUID()}),{code:'invalid_request'});
  assert.ok(voteDirectory.every(site => ![site.listing,site.url].some(url => /(^|\.)privateservers\.io$/.test(new URL(url).hostname))));
  assert.equal(new Set(voteDirectory.map(p=>new URL(p.url).hostname)).size,voteDirectory.length);
  assert.ok(voteDirectory.every(p=>/^[a-z0-9]{1,32}$/.test(p.key)));
  assert.equal(new Set(voteDirectory.map(p=>p.key)).size,voteDirectory.length);
  assert.throws(()=>parseClick({provider:'gamingtop100',requestId:randomUUID()}));
  for(const provider of voteDirectory){const parsed=parseClick({provider:provider.key,requestId:randomUUID()});assert.equal(parsed.provider.url,provider.url);const url=new URL(provider.url);assert.equal(url.protocol,'https:');assert.equal(url.username,'');}
});
test('direct voting routes keep a same-site fallback and never carry account parameters',()=>{
  const suffixes={topg:'#vote',ggserverlist:'/vote',gamestop200:'/vote',topserver:'/vote',privateserverindex:'/vote', topofmmos:"/vote", serveurprive:"/vote", privateservernet:"/vote",
    rankmu:"#vote",bestservers:"/vote",privategameservers:"/vote",pvperz:"/vote",dangertop100:"/vote"};
  const direct = {
    toppsarena: "https://toppsarena.com/vote/309",
    x100top: "https://x100top.com/vote/blackout-wow-custom/",
    rankedprivate: "https://rankedprivateservers.com/vote?id=180",
    supremetop100: "https://supremetop100.com/vote/70055ae4-82ac-45b6-b615-f3f330208adb",
    mmotop100: "https://mmotop100.com/vote/46",
    rulocus: "https://www.rulocus.com/top-wow-private-servers/blackout-wow-255/vote/",
    vtop100: "https://vtop100.com/vote/15675-blackout-wow",
    warperia: "https://warperia.com/server/blackout-wow-255/overview/",
    topforge: "https://topforge.live/vote/blackout-wow-255",
    gametoor: "https://gametoor.com/in/3313",
    mtop: "https://mtop.site/page/vote/site/377291798211361970615",
    etopgames: "https://www.etopgames.com/index.php?a=in&u=BlackoutWoW",
    elitetop100x: "https://www.elitetop100x.com/vote/2325",
    topserverssite: "https://topservers.site/wow/listings/blackout-wow-255#listing-overview:~:text=Vote%20for%20this%20listing",
    toprealms: "https://toprealms.com/vote/blackout-wow-255",
    topserversgames: "https://topservers.games/vote/67",
    gamingtoplist: "https://gamingtoplist.net/vote/13",
    servertop100: "https://servertop100.com/vote/blackoutwow255",
    mmtop200: "https://mmtop200.com/vote/5437",
  };
  const queries = {privateserverws:"?a=in&u=BlackoutWoW"};
  for(const {key,url,listing} of voteDirectory){
    if(key==='xtremetop100'){
      assert.equal(listing,'https://www.xtremetop100.com/sitedetails-1132379044');
      assert.equal(url,'https://www.xtremetop100.com/in.php?site=1132379044');
    }else if(direct[key]){
      assert.equal(url,direct[key]);
    }else{
      assert.equal(url,listing+(suffixes[key]??''));
      assert.equal(new URL(url).search,queries[key]??'');
    }
    assert.doesNotMatch(url,/\/(?:login|edit|dashboard|submit)(?:\/|$)/);
    assert.equal(new URL(url).origin,new URL(listing).origin);
    assert.equal(new URL(listing).search,queries[key]??'');
    assert.equal(new URL(listing).hash,'');
  }
});
test('short and long cooldowns cross day and year boundaries',async()=>{
  const {nextVoteTime} = await import('../src/lib/voting/cooldowns.ts');
  const next=(key,time)=>nextVoteTime(key,new Date(time)).toISOString();
  assert.equal(next('serveurprive','2026-12-31T23:45:00Z'),'2027-01-01T01:15:00.000Z');
  assert.equal(next('topserverssite','2026-12-31T23:45:00Z'),'2027-01-01T23:45:00.000Z');
  assert.equal(next('rankedprivate','2026-12-31T23:45:00Z'),'2027-01-01T23:45:00.000Z');
});
test('the browser cannot select an owner, a coin amount or an arbitrary destination',()=>{
  const valid={provider:'gtop100',requestId:randomUUID()};
  for(const invalid of [null,[],{}, {...valid,provider:'constructor'},{...valid,provider:'__proto__'},{...valid,provider:'https://example.com'},{...valid,points:100},{...valid,portal_user_id:1},{...valid,accountId:1},{...valid,requestId:'same-click'}])assert.throws(()=>parseClick(invalid));
  assert.equal(parseClick({...valid,requestId:valid.requestId.toUpperCase()}).requestId,valid.requestId);
});

test('vote requests require an exact origin in production',()=>{
 const req=origin=>new Request('https://blackout.example/api/vote-coins',{headers:origin?{Origin:origin}:{}});
 assert.equal(isSameRequestOrigin(req('https://blackout.example')),true);
 for(const origin of [undefined,'null','https://other.example','http://blackout.example','https://blackout.example:444','https://blackout.example/path'])assert.equal(isSameRequestOrigin(req(origin)),false);
});

test('development loopback alias handling does not admit other hosts or ports',()=>{
 const req=origin=>new Request('http://localhost:4191/api/vote-coins',{headers:{Origin:origin}});
 assert.equal(isSameRequestOrigin(req('http://127.0.0.1:4191'),true),true);
 assert.equal(isSameRequestOrigin(req('http://127.0.0.1:4191')),false);
 for(const origin of ['http://127.0.0.1:4192','https://127.0.0.1:4191','http://outside.example:4191','http://localhost.evil.example:4191','http://localhost:4191/path','null'])assert.equal(isSameRequestOrigin(req(origin),true),false);
});

import {beginVote,checkVote,rewardMode,withRewards,receiptId} from '../src/lib/voting/confirmed.ts';
import {confirmedCallbacks} from '../src/lib/voting/verified-callbacks.ts';
import {randomBytes} from 'node:crypto';

test('the active click roster preserves historical receipts and every cooldown',async()=>{
  const ledger=isolatedWallet();
  await ledger.credit("11",{provider:'xtremetop100',requestId:randomUUID()});
  const old=await ledger.balance("11");
  const current=withRewards(old,"11");
  assert.equal(current.balance,old.balance);
  assert.deepEqual(current.history,old.history);
  assert.equal(current.providers.length,voteDirectory.length);
  assert.deepEqual(current.providers.filter(p=>p.verification==="check").map(p=>p.key),['vtop100']);
  const clickCount=voteDirectory.length - 1;
  assert.equal(current.providers.filter(p=>p.verification==="click").length,clickCount);
  for (const {key} of voteDirectory) if(rewardMode(key)==="click") {
    await assert.rejects(beginVote(ledger,"11",key),/provider_unavailable/);
    await assert.rejects(checkVote(ledger,"11",key,{}),/provider_unavailable/);
    assert.equal(current.providers.find(p=>p.key===key).nextVoteAt,old.providers.find(p=>p.key===key).nextVoteAt);
    const request={provider:key,requestId:randomUUID()};
    const result=withRewards(await ledger.credit("12",request),"12");
    assert.equal(result.credited,true);
    const timer=result.providers.find(p=>p.key===key).nextVoteAt;
    assert.equal(timer,nextVoteTime(key,new Date(result.history[0].at)).toISOString());
    assert.equal((await ledger.credit("12",request)).code,"already_recorded");
    assert.equal((await ledger.credit("12",{provider:key,requestId:randomUUID()})).code,"cooldown");
  }
  assert.equal((await ledger.balance("12")).balance,String(clickCount));
  assert.ok(old.providers.find(p=>p.key==='xtremetop100').nextVoteAt);
  assert.deepEqual((await ledger.balance("11")).history,old.history);
});

test('VTOP100 never rewards opening, an unfinished captcha, local claims or unauthenticated responses',async t=>{
  const ledger=isolatedWallet();
  const {attempt,url}=await beginVote(ledger,"11","vtop100");
  assert.match(url,/^https:\/\/vtop100\.com\/vote\/15675-blackout-wow\/[0-9a-f]{40}$/);
  const user=url.split('/').pop();
  let payload={ok:true,server:15675,user,voted:false,claimed:false,reward:false};
  const request=t.mock.method(globalThis,'fetch',async(path,options)=>{
    assert.equal(options.redirect,"error");
    assert.equal(options.cache,"no-store");
    assert.equal(options.headers.Authorization,undefined);
    assert.ok(path.startsWith("https://vtop100.com/api/v1/vote/15675/"));
    assert.ok(!path.includes("claim"));
    return Response.json(payload);
  });
  const verify=(body={attempt},account="11")=>checkVote(ledger,account,"vtop100",body);
  for(const body of [{attempt,credited:true},{attempt,account:"11"},{attempt,points:10},{attempt:"foo"},null])
    await assert.rejects(verify(body),/invalid_request/);
  await assert.rejects(verify({attempt:(Date.now()-4000000)+attempt.slice(13)}),/expired_vote/);
  assert.equal(request.mock.callCount(),0);
  assert.equal(await verify(),null);
  const accepted={...payload,voted:true,voted_at:new Date().toISOString()};
  payload=accepted;
  await assert.rejects(verify({attempt},"12"),/verification_unavailable/);
  assert.notEqual(request.mock.calls[0].arguments[0],request.mock.calls[1].arguments[0]);
  for(const bad of [{server:4},{voted:"true"},{claimed:true},{test:true},{ok:false},{user:"other"},
    {voted_at:"2020-03-10T00:00:00Z"},{voted_at:null},{voted_at:new Date(Date.now()+900000).toISOString()}]){
    payload={...accepted,...bad};
    await assert.rejects(verify(),/verification_unavailable|invalid_confirmation/);
  }
  assert.equal((await ledger.balance("11")).balance,"0");
  assert.equal((await ledger.balance("12")).balance,"0");
  assert.ok((await ledger.balance("11")).providers.every(p=>!p.nextVoteAt));
});

test('one verified vote is retryable after a lost response and starts exactly one 12 h timer',async t=>{
  const ledger=isolatedWallet();
  const first=await beginVote(ledger,"11","vtop100");
  const second=await beginVote(ledger,"11","vtop100");
  const voted_at=new Date().toISOString();
  t.mock.method(globalThis,'fetch',async path=>Response.json({ok:true,server:15675,user:path.split('/').pop(),
    voted:true,claimed:false,reward:false,voted_at}));
  const verify=({attempt})=>checkVote(ledger,"11","vtop100",{attempt});
  const unavailable={...ledger,credit(){throw Error("busy")}};
  await assert.rejects(checkVote(unavailable,"11","vtop100",{attempt:first.attempt}),/busy/);
  const original=await verify(first);
  assert.equal(original.credited,true);
  assert.equal(original.history.length,1);
  assert.equal(original.balance,"1");
  const after=await verify(first);
  assert.equal(after.code,"already_recorded");
  assert.equal(after.balance,"1");
  assert.equal((await verify(second)).code,"cooldown");
  await assert.rejects(beginVote(ledger,"11","vtop100"),/cooldown/);
  const timers=after.providers.filter(p=>p.nextVoteAt);
  assert.equal(timers.length,1);
  assert.equal(timers[0].key,"vtop100");
  assert.equal(Date.parse(timers[0].nextVoteAt)-Date.parse(original.history[0].at),43200000);
  assert.equal((await ledger.balance("12")).balance,"0");
});

test('callbacks require linked ownership, a successful vote, and an intact, unexpired attempt for the same provider',async t=>{
  const ledger=isolatedWallet();
  const secret=randomBytes(32).toString('hex');
  const config={BLACKOUT_VOTE_LIVE:"gtop100,rulocus,topg,gametop",BLACKOUT_VOTE_INTENT_KEY:randomBytes(32).toString('hex'),GTOP100_PINGBACK_KEY:secret,
    RULOCUS_CALLBACK_SECRET:secret,BLACKOUT_VERIFIED_PROVIDERS_JSON:JSON.stringify({
      topg:{secret,voteUrl:'https://www.topg.org/wow-private-servers/server-686666?p={token}'},
      gametop:{secret,voteUrl:'https://gametop.gg/vote/fixture?username={token}',serverId:'123'}})};
  for(const [k,v] of Object.entries(config)){
    const before=process.env[k];
    t.after(()=>{if(before===undefined)delete process.env[k];else process.env[k]=before});
    process.env[k]=v;
  }
  const base="https://blackout-wow.com/api/voting/callback/";
  const send=(key,body)=>confirmedCallbacks(new Request(base+key,{method:"POST",
    headers:{"content-type":"application/json","idempotency-key":"event-1"},body:JSON.stringify(body)}),key);
  const {attempt,url}=await beginVote(ledger,"11","gtop100");
  assert.equal(new URL(url).searchParams.get("pingUsername"),attempt);
  assert.ok(!url.includes(secret));
  const row=[{pb_id:1},{success:0},{reason:"Vote accepted"},{pb_name:attempt}];
  const body={siteid:106096,pingbackkey:secret,Common:[row]};
  await assert.rejects(send("gtop100",{...body,pingbackkey:"bad"}),/invalid_confirmation/);
  await assert.rejects(send("gtop100",{...body,siteid:10}),/invalid_vote/);
  assert.deepEqual(await send("gtop100",{...body,test:true}),[]);
  const altered=(attempt[0]==='b'?'c':'b')+attempt.slice(1);
  const mixed=[row,[...row,{success:1}],[row[0],{success:1},...row.slice(2)],[...row.slice(0,3),{pb_name:altered}]];
  const proofs=await send('gtop100',{...body,Common:mixed});
  assert.deepEqual(proofs,[{account:"11",token:attempt}]);
  for(const p of [...proofs,...proofs]) await ledger.credit(p.account,{provider:'gtop100',requestId:receiptId('gtop100',p.token)});
  assert.equal((await ledger.balance("11")).balance,"1");
  for(const key of ["rulocus","topg"]){
    const req=token=>confirmedCallbacks(new Request(base+key+(key==="topg"?"?key="+secret+"&p_resp=":"?secret="+secret+"&callback=")+token),key);
    assert.deepEqual(await req(attempt),[]);
    const {attempt:token}=await beginVote(ledger,"12",key);
    assert.deepEqual(await req(token),[{account:"12",token}]);
  }
  const game=await beginVote(ledger,"13","gametop");
  const event={event:"vote",secret,server_id:123,username:game.attempt,timestamp:new Date().toISOString()};
  assert.deepEqual(await send("gametop",event),[{account:"13",token:game.attempt}]);
  assert.deepEqual(await send("gametop",{...event,test:true}),[]);
  t.mock.method(Date,'now',()=>Date.parse(event.timestamp)+3700000);
  assert.deepEqual(await send("gtop100",body),[]);
});
