import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {parseClick} from '../src/lib/voting/clicks.ts';
import {voteDirectory} from '../src/lib/voting/directory.ts';
import {isSameRequestOrigin} from '../src/lib/voting/request-origin.ts';
import {nextVoteTime} from '../src/lib/voting/cooldowns.ts';
import {readVoteCoinsResponse} from '../src/lib/voting/use-vote-coins.ts';

test('provider rules use elapsed hours or calendar-month resets, including leap years',()=>{
 const last=new Date('2026-12-12T10:15:30Z');
 for(const [key,hours] of Object.entries({topg:6,gtop100:24,gametop:12,ggserverlist:24,gamestop200:12,epictop100:12,x100top:12,topserver:12,privateserverindex:12}))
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
  assert.equal(voteDirectory.length,10);
  assert.equal(new Set(voteDirectory.map(p=>p.key)).size,10);
  assert.throws(()=>parseClick({provider:'gamingtop100',requestId:randomUUID()}));
  for(const provider of voteDirectory){const parsed=parseClick({provider:provider.key,requestId:randomUUID()});assert.equal(parsed.provider.url,provider.url);const url=new URL(provider.url);assert.equal(url.protocol,'https:');assert.equal(url.username,'');}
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
