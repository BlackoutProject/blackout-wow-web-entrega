import assert from 'node:assert/strict';
import {test,afterEach} from 'node:test';
import {requireAccountSession} from '../src/lib/account-session.ts';
import {GET as donorCatalog} from '../src/app/api/donor/catalog/route.ts';
import {authenticatedVoteUser} from '../src/lib/voting/service.ts';
import {accountStatus,readAccountStatus} from '../src/lib/account-status.ts';
import {GET as myStatus} from '../src/app/api/account/status/route.ts';
import {accessReference,loginProblem,recoveryProblem} from '../src/lib/account-access.ts';

test('support references contain only the failed step, status and UTC time',()=>{
  const at=new Date('2026-12-13T10:00:11.111Z');
  assert.equal(accessReference('LOGIN',500,at),'LOGIN-500 · 2026-12-13 10:00:11 UTC');
  assert.equal(accessReference('MAIL',0,at),'MAIL-NET · 2026-12-13 10:00:11 UTC');
  assert.match(accessReference('RESET',-1,at),/^RESET-APP/);
  assert.equal(recoveryProblem(401,'RESET'),'auth.reset.invalid');
  assert.equal(recoveryProblem(400,'MAIL'),'auth.forgot.failed');
  assert.equal(recoveryProblem(503,'RESET'),'auth.reset.failed');
  for(const step of ['MAIL','RESET']){
    assert.equal(recoveryProblem(0,step),'auth.login.offline');
    assert.equal(recoveryProblem(429,step),'auth.login.rateLimited');
  }
});

test('portal login recognizes explicit credential rejections even inside an internal error',()=>{
  assert.equal(loginProblem({status:500,message:'Error interno',detail:'Bad credentials'}),'credentials');
  for (const reason of [' BAD CREDENTIALS ', 'Credenciales inválidas', 'Credenciales invalidas.', 'Credenciais inválidas']) {
    assert.equal(loginProblem({status:500,message:reason}),'credentials');
    assert.equal(loginProblem({status:400,message:'Error',detail:reason}),'credentials');
  }
  assert.equal(loginProblem({status:401,message:'Unauthorized'}),'credentials');
});

test('transport errors, service failures, and rate limits must not be blamed on the password',()=>{
  for(const [status,problem] of [[429,'rateLimited'],[0,'offline'],[502,'serviceError'],[503,'serviceError']]) {
    assert.equal(loginProblem({status,message:'Error',detail:'Bad credentials'}),problem);
  }
  for(const detail of [undefined, 'Database unavailable', 'Database error: Bad credentials', 'Bad credentials for SQL']) {
    assert.equal(loginProblem({status:500,message:'Error interno',detail}),'serviceError');
  }
  assert.equal(loginProblem({status:400,message:'Validation failed'}),'failed');
});

const owner={accountId:'55',username:'Example'};
const statusRow={account_id:55,checked_at:2000,vip_level:0,ban_start:null,ban_end:null,ban_reason:null,
  mute_time:'0',mute_reason:null,played_seconds:'3601',highest_level:255};

test('private panel only accepts the game identity verified by the service',async()=>{
  for (const code of [401,403,404,409]) {
    globalThis.fetch=async()=>Response.json(owner,{status:code});
    const result=await myStatus(valid());
    assert.equal(result.status,code===401 || code===403 ? 401 : 409);
    assert.equal(result.headers.get('Cache-Control'),'private, no-store');
    assert.equal(result.headers.get('Vary'),'Authorization');
    assert.deepEqual(Object.keys(await result.json()),['code']);
  }
  assert.equal((await myStatus(request())).status,401);
  assert.equal((await myStatus(new Request('https://blackout.example/api/account/status?accountId=55'))).status,400);
  const db={execute:async(sql,params)=>{
    assert.equal(sql,'CALL blackout_armory.read_my_account_status(?,?)');
    assert.deepEqual(params,['55','Example']);
    return [[[statusRow],{}]];
  }};
  const result=await readAccountStatus(db,owner);
  assert.equal(result.playedSeconds,3601);
  assert.equal(result.highestLevel,255);
  assert.equal(result.ban,null);
  assert.ok(!('mute' in result));
  assert.equal(result.vipLevel,0);
  for (const rows of [[],[statusRow,statusRow],[{...statusRow,account_id:99}]]) {
    await assert.rejects(readAccountStatus({execute:async()=>[[rows,{}]]},owner),{code:'account_unlinked'});
  }
});

test('missing or malformed SQL data cannot imply a clean account or standard membership',()=>{
  for(const bad of [{vip_level:null},{ban_start:1},{ban_end:0},{ban_start:10,ban_end:1},{played_seconds:'not available'},{highest_level:-1}])
    assert.throws(()=>accountStatus({...statusRow,...bad},owner));
});
test('temporary, permanent, future, expired and absent restrictions remain distinct',()=>{
  const read=changes=>accountStatus({...statusRow,...changes},owner);
  assert.deepEqual(read({ban_start:12,ban_end:12,ban_reason:'Repeated spam'}).ban,{start:12,until:null,reason:'Repeated spam'});
  assert.equal(read({ban_start:1,ban_end:2001}).ban.until,2001);
  assert.equal(read({ban_start:1,ban_end:2000}).ban,null);
  assert.equal(read({ban_start:2001,ban_end:3000}).ban,null);
  for (const level of [0,1,2,9]) assert.equal(read({vip_level:level}).vipLevel,level);
});
test('realm access comes from the linked account, separately from membership and website roles',()=>{
  const read=changes=>accountStatus({...statusRow,...changes},owner);
  for (const gmLevel of [0,1,2,3,5]) {
    assert.equal(read({gm_level:String(gmLevel),vip_level:2}).gmLevel,gmLevel);
  }
  assert.equal(read({portalRole:'ADMIN',vip_level:2}).gmLevel,null);
  assert.equal(read({gm_level:null}).gmLevel,null);
  for(const gm_level of [-1,256,'admin',false]) assert.throws(()=>read({gm_level}));
});
test('private status does not return moderator names, email, IP, token or account identifiers',()=>{
  const result=accountStatus({...statusRow,email:'hidden@example.invalid',bannedby:'internal staff',ban_start:1,ban_end:1,
    ban_reason:'address 192.0.2.1',mute_time:2400,mute_reason:'hidden@example.invalid',token:'fake'},owner);
  assert.equal(result.ban.reason,null);
  assert.ok(!('mute' in result));
  assert.deepEqual(Object.keys(result).sort(),['ban','checkedAt','gmLevel','highestLevel','playedSeconds','vipLevel']);
});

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
test('session recovery responds with an empty private result and fails closed',async()=>{
 const {GET}=await import('../src/app/api/account/session/route.ts');
 for(const [status,expected] of [[200,204],[401,401],[403,401],[404,409],[409,409],[503,503]]) {
   globalThis.fetch=async()=>Response.json({username:'Test',accountId:7},{status});
   const response=await GET(valid());
   assert.equal(response.status,expected);
   assert.equal(await response.text(),'');
   assert.match(response.headers.get('cache-control'),/no-store/);
   assert.equal(response.headers.get('vary'),'Authorization');
 }
 globalThis.fetch=async()=>Response.json({});
 assert.equal((await GET(valid())).status,409);
 assert.equal((await GET(request())).status,401);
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
