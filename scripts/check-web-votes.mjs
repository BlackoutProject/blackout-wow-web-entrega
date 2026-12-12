import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { webLedger, configuredWebLedger } from '../src/lib/voting/web-ledger.ts';
import { readVoteCoinsResponse } from '../src/lib/voting/use-vote-coins.ts';
import { GET, POST } from '../src/app/api/vote-coins/route.ts';
import { GET as ranking } from '../src/app/api/rankings/route.ts';

const click = (provider='topg') => ({ provider, requestId:randomUUID() });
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
test('month transitions keep the account balance and rank ten distinct anonymous aliases',async()=>{
  const {api,tick}=setup();
  for(let n=1;n<=13;n++) await api.credit(String(n),click());
  const current=await api.credit('3',click('privateserverhub'));
  tick(60000);
  assert.equal((await api.credit('3',click('privateserverhub'))).balance,'3');
  assert.equal((await api.credit('3',click())).code,'cooldown');
  const past=await api.ranking('2026-12'), now=await api.ranking('2027-01');
  assert.equal(past.entries.length,10);
  assert.deepEqual(past.entries[0],{rank:1,guid:null,classId:null,score:'2',name:current.alias});
  assert.equal(now.entries.length,1);
  assert.equal(now.entries[0].score,'1');
  assert.deepEqual(now.months,['2027-01','2026-12']);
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
  assert.equal((await ranking(new Request(origin+'/api/rankings?category=votes'))).status,401);
  process.env.VOTE_CLICKS_ENABLED='true';
  assert.throws(configuredWebLedger,{code:'not_ready'});
});
