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
  assert.deepEqual(keys.slice(-3),['rankmu','mutop100','silkroadtop']);
});
test('every configured directory has a unique key and an HTTPS destination',()=>{
  assert.equal(voteDirectory.length,44);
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
    x100top: "https://x100top.com/vote/blackout-wow-custom/",
    rankedprivate: "https://rankedprivateservers.com/vote?id=180",
    voterank: "https://voterank.net/vote/blackout-wow-255-wotlk-3-3-5a-custom",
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
    silkroadtop: "https://silkroadtopservers.com/server.php?id=437",
    topserverssite: "https://topservers.site/wow/listings/blackout-wow-255#listing-overview:~:text=Vote%20for%20this%20listing",
    toprealms: "https://toprealms.com/vote/blackout-wow-255",
    topserversgames: "https://topservers.games/vote/67",
    gamingtoplist: "https://gamingtoplist.net/vote/13",
    servertop100: "https://servertop100.com/vote/blackoutwow255",
    mmtop200: "https://mmtop200.com/vote/5437",
  };
  const queries = {privateserverws:"?a=in&u=BlackoutWoW",silkroadtop:"?id=437"};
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
