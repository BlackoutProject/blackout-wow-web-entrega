import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac,randomBytes,randomUUID} from 'node:crypto';
import {beginVote,checkVote,pilotLink,receiptId,rewardMode,withRewards} from '../src/lib/voting/confirmed.ts';
import {confirmedCallbacks} from '../src/lib/voting/verified-callbacks.ts';
import {confirmedByApi} from '../src/lib/voting/provider-checks.ts';
import {webLedger,validateVoteLedger} from '../src/lib/voting/web-ledger.ts';
import {voteDirectory} from '../src/lib/voting/directory.ts';

const signed = ['gtop100','rulocus','gametop','mmotop100','mmtop200','elitetop100x','privateserverws',
  'topprivateservers','gtopservers','gametoor','rankmu','dangertop100','rankserveur'];
const api = ['bestservers','topofmmos','toprealms'];
const keys = Object.fromEntries([...signed,...api].map(k=>[k,randomBytes(24).toString('hex')]));
const site = key => voteDirectory.find(s=>s.key===key);
const ledger = () => {
  const files = new Map();
  return webLedger({
    async read(path){return structuredClone(files.get(path) ?? {ledger:{version:1,accounts:{}},etag:'0'})},
    async replace(path,ledger,etag){
      if ((files.get(path)?.etag ?? '0')!==etag) return false;
      files.set(path,structuredClone({ledger:validateVoteLedger(ledger),etag:String(Number(etag)+1)}));
      return true;
    }
  });
};
const base = 'https://blackout-wow.com/api/voting/callback/';
function config(t,live='') {
  const env = {BLACKOUT_VOTE_KEYS:JSON.stringify(keys),BLACKOUT_VOTE_LIVE:live,BLACKOUT_VOTE_PILOT_ACCOUNT:'11',
    BLACKOUT_VOTE_INTENT_KEY:randomBytes(32).toString('hex'),BLACKOUT_TOPREALMS_SIGNED:'0'};
  for(const [k,v] of Object.entries(env)){
    const before = process.env[k];
    t.after(()=>{if(before===undefined)delete process.env[k];else process.env[k]=before});
    process.env[k]=v;
  }
}
function callback(key,token,secret=keys[key],bad=false) {
  const url = base+key;
  const get = data=>new Request(url+'?'+new URLSearchParams(data));
  const form = data=>new Request(url,{method:'POST',body:new URLSearchParams(data)});
  const json = (body,headers={},suffix='')=>new Request(url+suffix,{method:'POST',body:JSON.stringify(body),
    headers:{'content-type':'application/json',...headers}});
  const time = Math.floor(Date.now()/1000);
  const mac = raw=>createHmac('sha256',secret).update(raw).digest('hex');
  switch(key){
    case 'gtop100':return json({siteid:106096,pingbackkey:secret,Common:[[{pb_id:2},{success:bad?1:0},{reason:"Vote accepted"},{pb_name:token}]]});
    case 'rulocus':return form({callback:token,secret,...bad&&{test:1}});
    case 'gametop':return json({secret,event:'vote',test:bad,server_id:381,username:token,timestamp:new Date().toISOString()},{'idempotency-key':'abc123'});
    case 'mmotop100':return form({vote_id:'888',server_id:'46',user:token,ip:'192.0.2.1',time,
      sig:mac(['888','46',token,'192.0.2.1',time].join('|')),...bad&&{test:'1'}});
    case 'mmtop200':return form({uid:token,postback_password:secret,vote_counted:bad?0:1});
    case 'elitetop100x':return get({custom:token,secret,...bad&&{test:1}});
    case 'privateserverws':return form({secret,userid:token,voted:bad?0:1});
    case 'topprivateservers':return form({secretkey:secret,custom:token,...bad&&{test:1}});
    case 'gtopservers':return json({source:'gtopservers.com',event:'vote',server_id:bad?'foreign':'aa6b6f6c-9295-47d6-a415-602c9d2a9a6e',
      username:token,voted_at:new Date().toISOString()},{},'?secret='+secret);
    case 'gametoor':return form({custom:token,key:secret,already_voted:bad?1:0});
    case 'rankmu':return get({account:token,key:secret,vid:'999',site:bad?'other':'rankmu'});
    case 'rankserveur':{
      const data={type:'vote.created',data:{server_id:bad?'foreign':'cc1be551-16d7-4b27-88c4-c2fc4ea58a4a',
        vote_id:'abc123',player_name:token,voted_at:new Date().toISOString()}};
      return json(data,{'x-rs-signature':'sha256='+mac(JSON.stringify(data)),'x-rs-event':'vote.created'});
    }
    case 'dangertop100':{
      const data={event:'vote',server_id:116,userId:token,nickname:token,ts:time,success:!bad};
      return json(data,{'x-signature':mac(JSON.stringify(data))});
    }
    default:assert.fail('missing test vector');
  }
}

test('bad configuration cannot disable an ordinary coin',async t=>{
  config(t,signed.join(','));
  for (const raw of ['{','null','"hello"',JSON.stringify({rankmu:'bad'}),JSON.stringify({rankmu:keys.gametop,gametop:keys.gametop})]){
    process.env.BLACKOUT_VOTE_KEYS=raw;
    assert.equal(rewardMode('rankmu'),'click');
    assert.equal(await pilotLink(ledger(),'11',site('rankmu')),undefined);
  }
  assert.equal(rewardMode('vtop100'),'check');
});

test('VoteRank is closed even when a previous callback configuration remains', async t=>{
  config(t,'voterank');
  process.env.BLACKOUT_VOTE_KEYS=JSON.stringify({...keys,voterank:randomBytes(24).toString('hex')});
  const db=ledger();
  await assert.rejects(beginVote(db,'11','voterank'),/provider_unavailable/);
  await assert.rejects(checkVote(db,'11','voterank',{}),/provider_unavailable/);
  await assert.rejects(confirmedCallbacks(new Request(base+'voterank'),'voterank',db),/provider_unavailable/);
  assert.equal((await db.balance('11')).balance,'0');
});

for (const key of signed) {
  test(key+' / private trial grants the usual coin and cannot be replayed after activation',async t=>{
    config(t);
    const db=ledger();
    assert.equal(rewardMode(key),'click');
    const before=await db.credit('11',{provider:key,requestId:randomUUID()});
    const trial=await pilotLink({},'11',site(key));
    assert.match(trial.attempt,/^[a-f0-9]{24}$/);
    assert.deepEqual(await confirmedCallbacks(callback(key,trial.attempt.slice(0,8)+'0'.repeat(16)),key),[]);
    assert.equal(await pilotLink(db,'12',site(key)),undefined);
    assert.ok(trial.url.includes(trial.attempt));
    assert.equal(new URL(trial.url).origin,new URL(site(key).url).origin);
    assert.ok(!trial.url.includes(keys[key]));
    const req=()=>confirmedCallbacks(callback(key,trial.attempt),key,db);
    assert.equal((await req())[0].account,'11');
    process.env.BLACKOUT_VOTE_LIVE=key;
    assert.deepEqual(await req(),[]);
    const current=await db.balance('11');
    assert.equal(current.balance,'1');
    assert.deepEqual(before.history,current.history);
    assert.deepEqual(before.providers,current.providers);
  });
  test(key+' / authenticated success only, exact account, one immutable receipt',async t=>{
    config(t,key);
    const db=ledger();
    const {attempt,url}=await beginVote(db,'12',key);
    assert.equal(rewardMode(key),'callback');
    assert.equal(withRewards(await db.balance('12'),'12').providers.filter(p=>p.verification==='click').length,voteDirectory.length-2);
    assert.equal(attempt.length,key==='topprivateservers'?32:72);
    assert.ok(!url.includes(keys[key]));
    const send=(token=attempt,secret=keys[key],bad=false)=>confirmedCallbacks(callback(key,token,secret,bad),key,db);
    await assert.rejects(send(attempt,'incorrect'),/invalid_confirmation/);
    assert.deepEqual(await send(attempt,keys[key],true),[]);
    assert.deepEqual(await send(attempt.slice(0,-1)+(attempt.endsWith('0')?'1':'0')),[]);
    const [proof]=await send();
    assert.equal(proof.account,'12');
    const save=()=>db.credit(proof.account,{provider:key,requestId:receiptId(key,proof.token)});
    const first=await save();
    assert.equal(first.balance,'1');
    assert.equal((await save()).code,'already_recorded');
    assert.deepEqual((await db.balance('12')).providers,first.providers);
    assert.equal((await db.balance('11')).balance,'0');
    await assert.rejects(beginVote(db,'12',key),/cooldown/);
  });
}
for (const key of api) test(key+' / read-only account-bound checks, unavailable provider, retry',async t=>{
  config(t);
  const db=ledger();
  const trial=await pilotLink(db,'11',site(key));
  const results={toprealms:'{"voted":true}',topofmmos:'474',bestservers:'1'};
  let response=results[key];
  const calls=[];
  t.mock.method(globalThis,'fetch',async (path,options)=>{
    const u=new URL(path);
    assert.equal(u.protocol,'https:');
    assert.equal(options.redirect,'error');
    assert.equal(options.cache,'no-store');
    assert.ok(!path.includes('claim'));
    calls.push(u.searchParams.get('username')??u.searchParams.get('TokenID'));
    return new Response(response);
  });
  assert.equal(rewardMode(key),'click');
  assert.ok(trial.check && trial.url.includes(await confirmedByApi(site(key),'11',trial.attempt,true)));
  process.env.BLACKOUT_VOTE_LIVE=key;
  const start=await beginVote(db,'11',key);
  assert.ok(!start.url.includes(keys[key]));
  const verify=()=>checkVote(db,'11',key,{attempt:start.attempt});
  response=key==='toprealms'?'{"voted":false}':'0';
  assert.equal(await verify(),null);
  assert.ok(start.url.includes(calls.at(-1)));
  await checkVote(db,'12',key,{attempt:start.attempt});
  assert.notEqual(calls.at(-1),calls.at(-2));
  for (response of ['2','<html>login</html>','{"voted":true,"test":true}']) await assert.rejects(verify(),/verification_unavailable/);
  assert.equal((await db.balance('11')).balance,'0');
  response=results[key];
  assert.equal((await verify()).balance,'1');
  assert.equal((await verify()).code,'already_recorded');
  assert.equal((await db.balance('12')).balance,'0');
});

test('TopRealms requires the original signed bytes, correct listing, real vote and current account binding',async t=>{
  const key='toprealms';
  config(t,key);
  process.env.BLACKOUT_TOPREALMS_SIGNED='1';
  const db=ledger();
  const {attempt,url}=await beginVote(db,'11',key);
  assert.equal(rewardMode(key),'callback');
  assert.equal(new URL(url).searchParams.get('username'),attempt);
  const notice=(fields={},suffix='')=>{
    const raw=JSON.stringify({event:'vote',server_id:171,username:attempt,timestamp:new Date().toISOString(),...fields});
    const signature=createHmac('sha256',keys[key]).update(raw).digest('hex');
    return confirmedCallbacks(new Request(base+key,{method:'POST',body:raw+suffix,
      headers:{'content-type':'application/json','x-toprealms-signature':signature}}),key,db);
  };
  await assert.rejects(notice({},' '),/invalid_confirmation/);
  for(const field of [{test:true},{server_id:172},{event:'ping'},{username:'invalid'},{success:false}]){
    assert.deepEqual(await notice(field),[]);
  }
  const [proof]=await notice();
  assert.equal(proof.account,'11');
  assert.deepEqual(await notice(),[proof]);
  await assert.rejects(checkVote(db,'11',key,{attempt}),/provider_unavailable/);
});
