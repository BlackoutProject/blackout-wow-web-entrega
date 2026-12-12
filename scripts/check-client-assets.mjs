import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createDisplayInfoReader} from '../src/lib/armory/client-assets.ts';
import {assetKey,externalAssetUrl} from '../src/lib/armory/asset-path.ts';
import {GET,HEAD} from '../src/app/api/armory/assets/[...path]/route.ts';
import {mkdtemp,mkdir,writeFile,unlink,rmdir} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

test('asset delivery is limited to game resources and rejects traversal and private files',()=>{
 assert.equal(assetKey(['DBFilesClient','ItemDisplayInfo.dbc']),'dbfilesclient/itemdisplayinfo.dbc');
 for(const parts of [[],['..','key.pem'],['character','..','secret.blp'],['character','C:\\secret.blp'],['character','https://bad.blp'],['character','.env'],['etc','file.blp']]) assert.equal(assetKey(parts),null);
 assert.equal(externalAssetUrl('https://api.blackout-wow.com/armory-assets/v1','item/model name.m2'),'https://api.blackout-wow.com/armory-assets/v1/item/model%20name.m2');
 for(const base of ['http://example.test/','file:///c:/','https://user:pass@example.test/','https://example.test/?url=','https://example.test/#other']) assert.throws(()=>externalAssetUrl(base,'item/model.m2'));
});
test('production assets support external delivery and local GET/HEAD without enabling development extraction',async()=>{
 const before={base:process.env.ARMORY_ASSET_BASE_URL,dir:process.env.ARMORY_ASSET_DIRECTORY};
 const temp=await mkdtemp(path.join(os.tmpdir(),'blackout-assets-'));
 const sub=path.join(temp,'dbfilesclient'),file=path.join(sub,'itemdisplayinfo.dbc');
 const context={params:Promise.resolve({path:['dbfilesclient','itemdisplayinfo.dbc']})};
 try{
  await mkdir(sub);await writeFile(file,new Uint8Array([1,2,3,4]));
  process.env.ARMORY_ASSET_DIRECTORY=temp;delete process.env.ARMORY_ASSET_BASE_URL;
  const head=await HEAD(new Request('https://web.test/api/armory/assets/dbfilesclient/itemdisplayinfo.dbc',{method:'HEAD'}),context);
  assert.equal(head.status,200);assert.equal(head.headers.get('content-length'),'4');assert.equal(await head.text(),'');
  const get=await GET(new Request('https://web.test/api/armory/assets/dbfilesclient/itemdisplayinfo.dbc'),context);
  assert.deepEqual([...new Uint8Array(await get.arrayBuffer())],[1,2,3,4]);
  process.env.ARMORY_ASSET_BASE_URL='https://api.blackout-wow.com/armory-assets/v1/';
  const redirected=await GET(new Request('https://web.test/api/armory/assets/dbfilesclient/itemdisplayinfo.dbc'),context);
  assert.equal(redirected.status,307);assert.equal(redirected.headers.get('location'),'https://api.blackout-wow.com/armory-assets/v1/dbfilesclient/itemdisplayinfo.dbc');
  assert.equal((await GET(new Request('https://web.test/'),{params:Promise.resolve({path:['..','secret.pem']})})).status,404);
  process.env.ARMORY_ASSET_BASE_URL='http://invalid.test/';
  assert.equal((await GET(new Request('https://web.test/'),context)).status,503);
 }finally{
  for(const [key,value] of [['ARMORY_ASSET_BASE_URL',before.base],['ARMORY_ASSET_DIRECTORY',before.dir]]){
   if(value===undefined)delete process.env[key];else process.env[key]=value;
  }
  await unlink(file);await rmdir(sub);await rmdir(temp);
 }
});

test('model and icons share one download, and aborting one consumer preserves the other',async()=>{
 let finish,calls=0;
 const reader=createDisplayInfoReader(async()=>{calls++;return new Promise(resolve=>{finish=()=>resolve(new Response(new Uint8Array([1,2,3])));});});
 const abort=new AbortController();const first=reader(abort.signal),second=reader();
 abort.abort();finish();
 await assert.rejects(first,{name:'AbortError'});
 assert.deepEqual([...new Uint8Array(await second)],[1,2,3]);
 assert.equal(await reader(),await second);assert.equal(calls,1);
});
test('a cache body-read failure retries once without cache',async()=>{
 const modes=[];const reader=createDisplayInfoReader(async(_url,options)=>{
  modes.push(options.cache);
  if(modes.length===1)return {ok:true,arrayBuffer:async()=>{throw new TypeError('Failed to fetch')}};
  return new Response(new Uint8Array([7]));
 });
 assert.equal((await reader()).byteLength,1);assert.deepEqual(modes,['default','no-store']);
});
test('HTTP errors are not retried automatically or permanently cached',async()=>{
 let calls=0;const reader=createDisplayInfoReader(async()=>++calls===1?new Response(null,{status:503}):new Response(new Uint8Array([8])));
 await assert.rejects(reader(),/display_info_unavailable/);assert.equal(calls,1);
 assert.equal((await reader()).byteLength,1);assert.equal(calls,2);
});
