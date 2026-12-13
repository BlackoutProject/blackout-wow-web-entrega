import assert from 'node:assert/strict';
import test from 'node:test';
import {sessionRecovery, renewalDelay} from '../src/lib/session-renewal.ts';

const old = { accessToken:'expired',refreshToken:'old' };
const replacement = { accessToken:'next',refreshToken:'rotated' };
test('a concurrent 401 takes priority when the scheduled renewal is refused',async()=>{
  let fail;
  const flow=setup(()=>new Promise((_,reject)=>{ fail=reject; }));
  const first=flow.recover('expired',false), second=flow.recover('expired');
  fail(Object.assign(Error(),{status:401}));
  assert.deepEqual(await Promise.all([first,second]),['expired','expired']);
  assert.equal(flow.count(),1);
  assert.equal(flow.read().accessToken,null);
});
function setup(exchange, start=old) {
  let session = start, requests = 0;
  const save = next => { session = next; };
  const recover = sessionRecovery(()=>session, async rt=>{requests++;return exchange(rt)},save);
  return {recover,save,read:()=>session,count:()=>requests};
}
test('wallet and account renew once when several requests expire together',async()=>{
  const flow = setup(rt=>{assert.equal(rt,'old');return replacement});
  assert.deepEqual(await Promise.all([flow.recover('expired'),flow.recover('expired')]),['renewed','renewed']);
  assert.equal(flow.count(),1);
  assert.deepEqual(flow.read(),replacement);
  assert.equal(await flow.recover('expired'),'changed');
  assert.equal(await flow.recover('next'),'expired');
  assert.equal(flow.count(),1);
});
test('refresh cannot restore a signed-out user or overwrite a different login',async()=>{
  for(const swapped of [{accessToken:null,refreshToken:null},{accessToken:'different',refreshToken:'other'}]){
    let finish;
    const flow=setup(()=>new Promise(resolve=>{finish=resolve}));
    const task=flow.recover('expired');
    flow.save(swapped);finish(replacement);
    assert.equal(await task,'changed');assert.equal(flow.read(),swapped);
  }
});
test('only a rejected session with no usable refresh signs the user out',async()=>{
  for(const status of [400,401,403,429,500,503,0]){
    const flow=setup(()=>{throw Object.assign(Error(),{status})});
    assert.equal(await flow.recover('expired',false),'unavailable');
    assert.equal(flow.read(),old);
    const rejected=[400,401,403].includes(status);
    assert.equal(await flow.recover('expired'),rejected?'expired':'unavailable');
    assert.equal(flow.read().accessToken,rejected?null:'expired');
  }
  const guest=setup(()=>{throw Error()},{accessToken:'expired',refreshToken:null});
  assert.equal(await guest.recover('expired'),'expired');assert.equal(guest.count(),0);
});
test('invalid API responses cannot grant a session and optional rotation is supported',async()=>{
  for(const data of [null,{},old,{accessToken:5},{accessToken:'next',refreshToken:7}]){
    const flow=setup(()=>data);assert.equal(await flow.recover('expired'),'unavailable');assert.equal(flow.read(),old);
  }
  const flow=setup(()=>({accessToken:'next'}));assert.equal(await flow.recover('expired'),'renewed');
  assert.equal(flow.read().refreshToken,'old');
});
test('the browser schedules renewal shortly before expiry and does not infer a login',()=>{
  const token = 'header.'+Buffer.from(JSON.stringify({exp:100})).toString('base64url')+'.test';
  assert.equal(renewalDelay(token,10_000),60_000);
  assert.equal(renewalDelay(token,95_000),0);
  assert.equal(renewalDelay('opaque',0),null);
  assert.equal(renewalDelay('x.invalid.x',0),null);
});
