// Run with node --conditions=react-server --import tsx --test scripts/check-token-mail.mjs
import assert from "node:assert/strict";
import {test} from "node:test";
import {randomUUID} from "node:crypto";
import mysql from "mysql2/promise";
import {canUseTokenMailbox, parseDelivery, personalBalance, ownerMailbox} from "../src/lib/voting/token-mail.ts";
import {isActivityOwner} from "../src/lib/owner-activity.ts";
import {POST} from "../src/app/api/account/vote-mail/route.ts";
import {mailCopy} from "../src/lib/voting/token-mail-copy.ts";

test("mailbox instructions cover every locale and either connection state",()=>{
  assert.deepEqual(Object.keys(mailCopy).sort(), ["de","en","es","fr","it","pt","ru"]);
  assert.equal(mailCopy.es.accept, "Aceptar");
  assert.match(mailCopy.es.refreshInbox, /selección de personajes.*entra de nuevo/);
  for (const copy of Object.values(mailCopy)) {
    assert.deepEqual(Object.keys(copy).sort(),Object.keys(mailCopy.es).sort());
    assert.ok(Object.values(copy).every(value=>value.trim().length>0));
    assert.doesNotMatch(copy.help,/offline|online|[cd]onectad|connecté|ausgeloggt|не в игре/i);
    assert.match(copy.collect,/30/);
    assert.match(copy.refreshInbox, /\((?:relog|релог)\)/i);
    assert.ok(copy.accept && copy.to);
    assert.notEqual(copy.accept,copy.confirm);
    assert.notEqual(copy.collect,copy.refreshInbox);
    assert.notEqual(copy.notSent,copy.unknown);
  }
});

test("all three accounts share receipts and a timeout never repeats a delivery", async t => {
  const local = {
    ARMORY_ENABLED:"true", ARMORY_DB_HOST:"127.0.0.1", ARMORY_DB_PORT:"3306",
    ARMORY_DB_USER:"fixture", ARMORY_DB_PASSWORD:"fixture", BLACKOUT_MYSQL_TLS_PROFILE:"",
  };
  const env = {...process.env};
  Object.assign(process.env,local);
  t.after(() => {
    for (const key of Object.keys(local)) {
      if (env[key] === undefined) delete process.env[key];
      else process.env[key] = env[key];
    }
  });
  const calls = [];
  let problem;
  t.mock.method(mysql,"createConnection",async () => ({
    execute: async (sql, params) => {
      const routine = sql.split(".")[1].split("(")[0];
      calls.push(routine);
      if (problem && routine === "token_mail_relog_v1") throw problem;
      return [[[{result:params[2] ? "sent" : "ready",sent:3}],[],[]]];
    },
    end: async () => {},
  }));
  const owner={accountId:"366",username:"ANDRESROD97"};
  const guest={accountId:"401",username:"Test"};
  for (const identity of [owner,guest,{accountId:"814",username:"Test2"}]) {
    assert.equal((await ownerMailbox(identity)).sent,3);
  }
  assert.deepEqual(calls.splice(0),Array(3).fill("token_mail_relog_v1"));
  problem = {code:"ER_PROCACCESS_DENIED_ERROR",sqlMessage:"routine blackout_armory.token_mail_relog_v1"};
  await ownerMailbox(owner);
  await ownerMailbox(guest);
  assert.deepEqual(calls.splice(0),["token_mail_relog_v1","owner_token_mail_v2","token_mail_relog_v1","pilot_token_mail_v1"]);
  const order={requestId:randomUUID(),amount:3,guid:10,before:0};
  for (const err of [{code:"ETIMEDOUT"},{code:"ER_SP_DOES_NOT_EXIST",sqlMessage:"other_routine"}]) {
    problem=err;
    await assert.rejects(ownerMailbox(guest,order),e=>e===err);
    assert.deepEqual(calls.splice(0),["token_mail_relog_v1"]);
  }
});

test("the browser cannot pick an account, item, price or unbounded amount",()=>{
  const valid={requestId:randomUUID(),amount:1,before:0,guid:42};
  assert.deepEqual(parseDelivery(valid),valid);
  for(const field of [{accountId:"1"},{username:"test"},{item:1},{balance:10},{amount:1.9},{amount:50001},
    {amount:"1"},{amount:0},{before:-1},{guid:0},{guid:4294967296},{requestId:"none"}])
    assert.throws(()=>parseDelivery({...valid,...field}),/invalid_request/);
});

test("the two pilot accounts can redeem tokens without inheriting the owner's analytics",async()=>{
  for (const accountId of ["401","814"]) {
    const user={accountId,username:"LocalFixture"};
    assert.equal(canUseTokenMailbox(user),true);
    assert.equal(isActivityOwner(user),false);
    const gross={balance:"15",history:[{amount:15}]};
    const mail={sent:15,characters:[],recent:[]};
    const net=await personalBalance(user,gross,mail);
    assert.equal(net.balance,"0");
    assert.equal(gross.balance,"15");
    assert.deepEqual(net.history,gross.history);
    assert.equal(canUseTokenMailbox({...user,username:" "}),false);
  }
});

test("uninvited accounts cannot unlock the mailbox by using a character name or role",async()=>{
  for(const name of ["Ivy","Druidmasters","ANDRESROD97"]){
    const identity={accountId:"100",username:name,portalRole:"ADMIN"};
    assert.equal(canUseTokenMailbox(identity),false);
    await assert.rejects(ownerMailbox(identity),/forbidden/);
  }
});

test("uninvited players and other administrators never receive a mailbox or a debit",async()=>{
  const identity={accountId:"100",username:"Other",portalRole:"ADMIN"};
  const wallet={balance:"432"};
  assert.equal(await personalBalance(identity,wallet,{sent:10}),wallet);
  await assert.rejects(ownerMailbox(identity),/forbidden/);
});

test("an unauthenticated, external or impersonated request cannot reach the game",async()=>{
  const origin="https://blackout-wow.com";
  const request=(originHeader,auth)=>new Request(origin+"/api/account/vote-mail",{
    method:"POST",headers:{origin:originHeader,authorization:auth,"Content-Type":"application/json"},
    body:JSON.stringify({amount:1,guid:1,requestId:randomUUID(),before:0}),
  });
  const fetch = globalThis.fetch;
  let calls=0;
  try {
    globalThis.fetch=async()=>{calls++;return Response.json({accountId:7,username:"Other",portalRole:"ADMIN"});};
    assert.equal((await POST(request("https://example.invalid","Bearer test"))).status,403);
    assert.equal((await POST(request(origin,""))).status,401);
    assert.equal(calls,0);
    assert.equal((await POST(request(origin,"Bearer test"))).status,403);
    assert.equal(calls,1);
  } finally {globalThis.fetch=fetch;}
});
