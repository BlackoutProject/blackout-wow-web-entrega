import assert from 'node:assert/strict';
import {test,afterEach} from 'node:test';
import {requireAccountSession} from '../src/lib/account-session.ts';
import {GET as donorCatalog} from '../src/app/api/donor/catalog/route.ts';
import {authenticatedVoteUser} from '../src/lib/voting/service.ts';

const originalFetch=globalThis.fetch, enabled=process.env.VOTE_CLICKS_ENABLED;
const originalEnv=Object.fromEntries(['NODE_ENV','ARMORY_LOCAL_SNAPSHOT','ARMORY_ENABLED'].map(key=>[key,process.env[key]]));
const request=authorization=>new Request('https://blackout.example/api/donor/catalog',{headers:authorization?{Authorization:authorization}:{}});
const valid=()=>request('Bearer test-session-only');
afterEach(()=>{globalThis.fetch=originalFetch;if(enabled===undefined)delete process.env.VOTE_CLICKS_ENABLED;else process.env.VOTE_CLICKS_ENABLED=enabled;
 for(const [key,value] of Object.entries(originalEnv)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
});

test('existing accounts can use auto-filled credentials with an unchanged game password',async()=>{
 const {loginFields}=await import('../src/lib/account-access.ts');
 const form=new FormData();
 form.set('username','  OldUser  ');form.set('password',' xY ');
 assert.deepEqual(loginFields(form),{username:'OldUser',password:' xY '});
 form.set('username','  ');
 assert.equal(loginFields(form),null);
 form.set('username','OldUser');form.delete('password');
 assert.equal(loginFields(form),null);
});
test('only an explicitly supplied and selected legacy username space is preserved',async()=>{
 const {loginFields}=await import('../src/lib/account-access.ts');
 const form=new FormData();
 form.set('username','Legacy ');form.set('password',' xY ');
 assert.equal(loginFields(form).username,'Legacy');
 form.set('keepSpace','on');
 assert.deepEqual(loginFields(form),{username:'Legacy ',password:' xY '});
 for(const name of ['Legacy',' Legacy ','Legacy  ','Legacy\t']){
  form.set('username',name);
  assert.equal(loginFields(form).username,'Legacy');
 }
 form.set('username','  ');
 assert.equal(loginFields(form),null);
});
test('login and password recovery preserve account, voting and monthly ranking links',async()=>{
 const {loginDestination,accessLink}=await import('../src/lib/account-access.ts');
 for (const target of ['/votar','/cuenta#vote-coins','/cuenta/showroom','/dashboard/productos','/armeria/clasificaciones?category=votes&month=2026-11']) {
   let next=target;
   for (const page of ['/recuperar','/restablecer','/login']) {
     next=new URL(accessLink(page,next),'https://blackout-wow.com').searchParams.get('next');
   }
   assert.equal(loginDestination(next),target);
 }
 for(const route of [null,'','/login','/registro','/api/vote-coins','//example.org','https://example.org','/  /','/\\example.org']) {
   assert.equal(loginDestination(route),'/cuenta');
 }
});
test('recovery email is handed to the next screen only once',async()=>{
 const {prepareRecovery,takeRecoveryEmail}=await import('../src/lib/recovery-email.ts');
 prepareRecovery('  test@example.invalid ');
 assert.equal(takeRecoveryEmail(),'test@example.invalid');
 assert.equal(takeRecoveryEmail(),'');
});
test('existing accounts with zero characters use their service ID for account access',async()=>{
 for(const accountId of [1,'2',1024]) {
   globalThis.fetch=async()=>Response.json({username:'Existing',accountId,characterCount:0});
   assert.deepEqual(await requireAccountSession(valid()),{username:'Existing',accountId:String(accountId)});
 }
});
test('anonymous or malformed sessions are rejected before contacting any service',async()=>{
 globalThis.fetch=()=>{throw Error('Must not contact the account service');};
 for(const header of [undefined,'Basic abc','Bearer x y','Bearer '+ 'x'.repeat(8192)]) {
  await assert.rejects(requireAccountSession(request(header)),{code:'session_expired',status:401});
 }
});
test('a session is confirmed with the trusted account service without shared caching',async()=>{
 globalThis.fetch=async(url,options)=>{
  assert.equal(url,'https://api.blackout-wow.com/api/v1/me/game-account');
  assert.equal(options.headers.Authorization,'Bearer test-session-only');
  assert.equal(options.cache,'no-store');assert.equal(options.redirect,'error');
  return Response.json({username:'Test',accountId:7});
 };
 assert.deepEqual(await requireAccountSession(valid()),{username:'Test',accountId:'7'});
});
test('a present token cannot bypass an expired or rejected session',async()=>{
 for(const status of [401,403]){
  globalThis.fetch=async()=>Response.json({username:'Test',accountId:7},{status});
  await assert.rejects(requireAccountSession(valid()),{code:'session_expired',status:401});
 }
});
test('a missing or conflicting account link returns a support error and never grants access',async()=>{
 for(const status of [404,409]){
  globalThis.fetch=async()=>Response.json({username:'Test',accountId:7},{status});
  await assert.rejects(requireAccountSession(valid()),{code:'account_unlinked',status:409});
  const res=await donorCatalog(valid());
  assert.equal(res.status,409);
  assert.deepEqual(await res.json(),{code:'account_unlinked'});
 }
});
test('network failures and invalid account responses never grant access',async()=>{
 for(const response of [()=>{throw Error('offline');},()=>new Response('bad json'),()=>Response.json({}, {status:503})]){
  globalThis.fetch=async()=>response();
  await assert.rejects(requireAccountSession(valid()),{code:'temporarily_unavailable',status:503});
 }
 for(const account of [null,{}, {username:'Test',accountId:0},{username:'Test',accountId:[2]},{username:' ',accountId:'2'},{username:'Test',accountId:Number.MAX_SAFE_INTEGER+1}]){
  globalThis.fetch=async()=>Response.json(account);
  await assert.rejects(requireAccountSession(valid()),{code:'account_unlinked',status:409});
 }
});
test('Donor catalog rejects direct anonymous and rejected-token requests',async()=>{
 globalThis.fetch=async()=>Response.json({code:'unauthorized'},{status:401});
 for(const req of [request(),valid()]){
  const response=await donorCatalog(req);
  assert.equal(response.status,401);assert.equal(response.headers.get('Cache-Control'),'no-store, private');
  assert.deepEqual(await response.json(),{code:'session_expired'});
 }
});
test('Donor catalog is available only after successful session verification',async()=>{
 process.env.NODE_ENV='development';process.env.ARMORY_LOCAL_SNAPSHOT='true';
 globalThis.fetch=async()=>Response.json({username:'Test',accountId:7});
 const response=await donorCatalog(valid());assert.equal(response.status,200);
 assert.equal(response.headers.get('Cache-Control'),'no-store, private');
 assert.equal(response.headers.get('Vary'),'Authorization');
 assert.ok((await response.json()).items.length>0);
});

test('production Donor catalog never substitutes an old export for an unavailable database',async()=>{
 process.env.NODE_ENV='production';process.env.ARMORY_LOCAL_SNAPSHOT='true';process.env.ARMORY_ENABLED='false';
 globalThis.fetch=async()=>Response.json({username:'Test',accountId:7});
 const response=await donorCatalog(valid());assert.equal(response.status,503);
 assert.deepEqual(await response.json(),{code:'temporarily_unavailable'});
});
test('Vote Coins rejects guests even when the points service is disabled',async()=>{
 process.env.VOTE_CLICKS_ENABLED='false';
 globalThis.fetch=()=>{throw Error('Disabled service must not access the account or database');};
 await assert.rejects(authenticatedVoteUser(request(),'click'),{code:'session_expired',status:401});
 await assert.rejects(authenticatedVoteUser(valid(),'click'),{code:'not_ready',status:503});
});
