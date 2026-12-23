import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {test} from 'node:test';
import {parseProviderConfig, voteLink, verifyGameTop, verifyPostback, verifyIndex, verifyX100, verifyTopServer, VoteError} from '../src/lib/voting/protocol.ts';
import {limitedJson, voteFailure} from '../src/lib/voting/http.ts';

const secret = 'local-test-only-not-a-real-provider-secret';
const token = 'abcdefghijklmnopqrstuvwxyz'.slice(0,24);
const raw = {gametop:{secret,serverId:'123',voteUrl:'https://gametop.gg/vote/fixture?username={token}'},
  topg:{secret,voteUrl:'https://www.topg.org/wow-private-servers/server-686666-{token}#vote'}};
const configs = parseProviderConfig(JSON.stringify(raw));
const now = Date.parse('2026-12-02T00:00:00Z');
const body = {event:'vote',secret,server_id:123,username:token,timestamp:new Date(now).toISOString()};
const rejects = (fn, code) => assert.throws(fn, e => e instanceof VoteError && e.code===code);

test('only configured HTTPS provider links can leave the website',()=>{
  assert.equal(voteLink(configs.gametop,token),'https://gametop.gg/vote/fixture?username='+token);
  for(const url of ['http://gametop.gg/{token}','https://gametop.gg.evil.invalid/{token}',
    'https://me:password@gametop.gg/{token}','https://gametop.gg:8443/{token}',
    'https://gametop.gg/{token}#fragment','https://gametop.gg/no-token','https://gametop.gg/{token}/{token}']) {
    rejects(()=>parseProviderConfig(JSON.stringify({gametop:{...raw.gametop,voteUrl:url}})),'not_ready');
  }
  rejects(()=>voteLink(configs.topg,'short'),'invalid_vote');
  assert.ok(!voteLink(configs.topg,token).includes(secret));
  assert.equal(voteLink(configs.topg,token),"https://www.topg.org/wow-private-servers/server-686666-"+token+"#vote");
  for (const suffix of ["686666?p={token}","686666-{token}#other","111111-{token}#vote"]) {
    const topg={secret,voteUrl:"https://topg.org/wow-private-servers/server-"+suffix};
    rejects(()=>parseProviderConfig(JSON.stringify({topg})),"not_ready");
  }
});

test('unknown/inherited provider names, malformed configs and weak secrets fail closed',()=>{
  for(const rawConfig of ['null','[]','{','{"constructor":{}}','{"__proto__":{}}','{"other":{}}'])
    rejects(()=>parseProviderConfig(rawConfig),'not_ready');
  assert.equal(parseProviderConfig(undefined).constructor,undefined);
  for(const change of [{secret:'short'},{serverId:'invalid'},{serverId:0}])
    rejects(()=>parseProviderConfig(JSON.stringify({gametop:{...raw.gametop,...change}})),'not_ready');
});

test('GameTop requires authenticated, correctly addressed, timestamped confirmations',()=>{
  const result = verifyGameTop(configs.gametop,body,'receipt-1',now);
  assert.equal(result.token,token); assert.equal(result.eventId,'receipt-1');
  assert.equal(result.votedAt.toISOString(),body.timestamp);
  for(const [changes,code] of [[{secret:'wrong'},'invalid_confirmation'],[{server_id:321},'invalid_vote'],
    [{event:'test'},'invalid_vote'],[{username:'someone-else'},'invalid_vote'],[{test:'false'},'invalid_vote'],
    [{timestamp:'yesterday'},'invalid_vote'],[{timestamp:'2026-12-03T00:00:00Z'},'expired_vote'],
    [{timestamp:'2026-11-29T00:00:00Z'},'expired_vote']])
    rejects(()=>verifyGameTop(configs.gametop,{...body,...changes},'receipt-1',now),code);
  rejects(()=>verifyGameTop(configs.gametop,body,null,now),'invalid_vote');
  assert.equal(verifyGameTop(configs.gametop,{...body,test:true},null,now),null);
});

test('TopG callback requires a private key and one unambiguous tracking token',()=>{
  const params = new URLSearchParams({key:secret,p_resp:token});
  assert.deepEqual(verifyPostback(configs.topg,params),{token,eventId:token,votedAt:null});
  rejects(()=>verifyPostback(configs.topg,new URLSearchParams({p_resp:token})),'invalid_confirmation');
  const duplicateKey = new URLSearchParams(params); duplicateKey.append('key',secret);
  rejects(()=>verifyPostback(configs.topg,duplicateKey),'invalid_confirmation');
  const duplicateToken = new URLSearchParams(params); duplicateToken.append('p_resp',token);
  rejects(()=>verifyPostback(configs.topg,duplicateToken),'invalid_vote');
  params.set('test','true'); assert.equal(verifyPostback(configs.topg,params),null);
});

test('callback body limits apply even without Content-Length; failures do not leak secrets',async()=>{
  const request = body => new Request('https://example.invalid/callback',{
    method:'POST',headers:{'content-type':'application/json'},body});
  assert.deepEqual(await limitedJson(request('{"event":"vote"}')),{event:'vote'});
  await assert.rejects(()=>limitedJson(request('x'.repeat(8193))),e=>e.status===413);
  await assert.rejects(()=>limitedJson(request('{broken')),e=>e.code==='invalid_request');
  const response = voteFailure(new Error('password=DO-NOT-EXPOSE; SELECT secret'));
  assert.equal(response.status,503);
  assert.equal(response.headers.get('cache-control'),'no-store, private');
  assert.deepEqual(await response.json(),{code:'temporarily_unavailable'});
});

test("provider authentication, timestamp, listing and token are mandatory",()=>{
  const config={serverId:"432", secret};
  const psi=new URLSearchParams({status:"success",site_id:"432",userid:token,vote_id:"991"});
  rejects(()=>verifyIndex(config,psi,null),"invalid_confirmation");
  assert.equal(verifyIndex(config,psi,"Bearer "+secret).eventId,"991");
  psi.set("status","failed");
  rejects(()=>verifyIndex(config,psi,"Bearer "+secret),"invalid_vote");
  const time=String(now/1000);
  const x=new URLSearchParams({server:"432",time,user:token});
  rejects(()=>verifyX100(config,x,now),"invalid_confirmation");
  x.set("sig",createHmac("sha256",secret).update(token+"|"+time).digest("hex"));
  assert.equal(verifyX100(config,x,now).token,token);
  rejects(()=>verifyX100(config,x,now+301000),"invalid_vote");
  x.set("server","123");
  rejects(()=>verifyX100(config,x,now),"invalid_vote");
  const reward=new URLSearchParams({reward:token,key:secret});
  assert.equal(verifyTopServer(config,reward).token,token);
  reward.delete("key");
  rejects(()=>verifyTopServer(config,reward),"invalid_confirmation");
});
