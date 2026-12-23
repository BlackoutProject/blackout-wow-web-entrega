import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {parseClick} from './legacy-vote-fixture.ts';
import {voteDirectory} from '../src/lib/voting/directory.ts';
import {isSameRequestOrigin} from '../src/lib/voting/request-origin.ts';
import {nextVoteTime} from '../src/lib/voting/cooldowns.ts';
import {latestSummary,readVoteCoinsResponse,startVoteLink} from '../src/lib/voting/use-vote-coins.ts';
import {webLedger} from '../src/lib/voting/web-ledger.ts';

test("opening the tracked link only starts an attempt and refuses unexpected hosts",async t=>{
  let ledger={version:1,accounts:{}};
  const api=webLedger({
    async read(){return {ledger:structuredClone(ledger),etag:"isolated"};},
    async replace(path,next){ledger=next;return true;},
  },undefined,{topg:{voteUrl:"https://topg.org/wow-private-servers/server-686666-{token}"}});
  let mode="ok";
  t.mock.method(globalThis,"fetch",async(path,options)=>{
    assert.equal(path,"/api/voting/start/topg");
    assert.equal(options.method,"POST");
    assert.equal(options.body,undefined);
    if(mode==="session")return new Response(null,{status:401});
    const result=await api.start("1","topg");
    return Response.json(mode==="bad"?{...result,url:"https://example.invalid/"}:result);
  });
  const open=()=>startVoteLink("token","topg",new AbortController().signal);
  const {summary,url}=await open();
  assert.ok(url.startsWith("https://topg.org/"));
  assert.equal(summary.balance,"0");
  assert.equal(summary.history.length,0);
  assert.equal((await open()).url,url);
  mode="bad";await assert.rejects(open(),/invalid_vote/);
  mode="session";await assert.rejects(open(),/session_expired/);
});
test('an earlier response cannot remove a coin or restore a timer after another directory responds',async()=>{
  const empty={balance:"0",providers:[],serverNow:"2026-12-01T00:00:00Z"};
  const first={...empty,balance:"1"},second={...empty,balance:"2"};
  const reset={...second,serverNow:'2099-01-01T00:00:00Z',providers:second.providers.map(p=>({...p,nextVoteAt:null}))};
  assert.equal(latestSummary(null,empty),empty);
  assert.equal(latestSummary(first,second),second);
  assert.equal(latestSummary(second,first),second);
  assert.equal(latestSummary(second,empty),second);
  assert.equal(latestSummary(reset,second),reset);
});

test('provider rules use elapsed hours or calendar-month resets, including leap years',()=>{
 const last=new Date('2026-12-12T10:15:30Z');
 for(const [key,hours] of Object.entries({topg:6,gtop100:24,gametop:12,ggserverlist:24,gamestop200:12,epictop100:12,x100top:12,topserver:12,privateserverindex:12,xtremetop100:12}))
  assert.equal(nextVoteTime(key,last).getTime()-last.getTime(),hours*3600000);
 for(const [from,to] of [['2026-12-31T23:59:59Z','2027-01-01T00:00:00.000Z'],['2028-02-01T00:00:00Z','2028-03-01T00:00:00.000Z'],['2028-02-29T23:59:59Z','2028-03-01T00:00:00.000Z']])assert.equal(nextVoteTime('privateserverhub',new Date(from)).toISOString(),to);
});

test('client rejects missing or duplicate cooldown state and accepts authoritative conflict state',async()=>{
 const valid={balance:'1',history:[],serverNow:'2026-12-12T10:00:00Z',providers:voteDirectory.map(p=>({key:p.key,nextVoteAt:null}))};
 assert.deepEqual(await readVoteCoinsResponse(Response.json(valid)),valid);
 for(const invalid of [{...valid,serverNow:'bad'},{...valid,providers:[]},{...valid,providers:[valid.providers[0],...valid.providers.slice(0,-1)]},{...valid,providers:valid.providers.map(p=>({...p,nextVoteAt:'bad'}))}])
  await assert.rejects(readVoteCoinsResponse(Response.json(invalid)));
 const conflict={...valid,code:'cooldown',providers:valid.providers.map(p=>({...p,nextVoteAt:p.key==='topg'?'2026-12-12T16:00:00Z':null}))};
 await assert.rejects(readVoteCoinsResponse(Response.json(conflict,{status:409})),error=>error.message==='cooldown'&&error.summary.balance==='1');
});

test('every configured directory has a unique key and an HTTPS destination',()=>{
  assert.equal(voteDirectory.length,11);
  assert.equal(new Set(voteDirectory.map(p=>p.key)).size,voteDirectory.length);
  assert.throws(()=>parseClick({provider:'gamingtop100',requestId:randomUUID()}));
  for(const provider of voteDirectory){const parsed=parseClick({provider:provider.key,requestId:randomUUID()});assert.equal(parsed.provider.url,provider.url);const url=new URL(provider.url);assert.equal(url.protocol,'https:');assert.equal(url.username,'');}
});
test('direct voting routes keep a same-site fallback and never carry account parameters',()=>{
  const suffixes={topg:'#vote',ggserverlist:'/vote',gamestop200:'/vote',topserver:'/vote',privateserverhub:'#vote',privateserverindex:'/vote'};
  for(const {key,url,listing} of voteDirectory){
    if(key==='xtremetop100'){
      assert.equal(listing,'https://www.xtremetop100.com/sitedetails-1132379044');
      assert.equal(url,'https://www.xtremetop100.com/in.php?site=1132379044');
    }else if(key==='gametop'){
      assert.equal(listing,'https://gametop.gg/servers/world-of-warcraft/blackout-wow');
      assert.equal(url,'https://gametop.gg/vote/blackout-wow');
    }else{
      assert.equal(url,listing+(suffixes[key]??''));
      assert.equal(new URL(url).search,'');
    }
    assert.equal(new URL(url).origin,new URL(listing).origin);
    assert.equal(new URL(listing).search,'');
    assert.equal(new URL(listing).hash,'');
  }
});
test('historical fixtures cannot select an owner, a coin amount or an arbitrary destination',()=>{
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
