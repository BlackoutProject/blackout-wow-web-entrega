import {mergeVisits,pendingSetup} from "../src/lib/activity-visits.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {GET} from "../src/app/api/account/activity/route.ts";
import {POST} from "../src/app/api/visits/route.ts";
import {datesFor, summarize} from "../src/lib/activity.ts";
import {isActivityOwner,readActivity} from "../src/lib/owner-activity.ts";

const url="https://blackout-wow.com/api/account/activity";
const request=(query="")=>new Request(url+query,{headers:{authorization:"Bearer sample"}});
test("Missing sessions and injected identity parameters are rejected without a database read",async()=>{
  assert.equal((await GET(new Request(url))).status,401);
  assert.equal((await GET(request("?accountId=1"))).status,400);
  const old=globalThis.fetch;
  try {
    globalThis.fetch=async()=>Response.json({username:"Another",accountId:7,portalRole:"ADMIN",canViewActivity:true});
    const result=await GET(request());
    assert.equal(result.status,403);
    assert.equal(result.headers.get("cache-control"),"private, no-store");
    assert.equal(result.headers.get("vary"),"Authorization");
    assert.deepEqual(await result.json(),{code:"denied"});
    globalThis.fetch=async()=>Response.json({}, {status:401});
    assert.equal((await GET(request())).status,401);
  } finally {globalThis.fetch=old}
});
test("Roles, similar names and client flags cannot enable the private reader",async()=>{
  for(const username of ["admin","OWNER","player", "test\\", "Аdmin", ""]){
    const who={accountId:"1",username,portalRole:"ADMIN",canViewActivity:true};
    assert.equal(isActivityOwner(who),false);
    await assert.rejects(readActivity({execute:()=>assert.fail("should not query")},who),{status:403});
  }
});
test("Presets use inclusive dates, handle leap days and previous calendar month",()=>{
  const select=p=>datesFor(p,"2026-12-16","2026-07-18");
  assert.deepEqual(select("today"),{from:"2026-12-16",to:"2026-12-16"});
  assert.deepEqual(select("yesterday"),{from:"2026-12-15",to:"2026-12-15"});
  for(const p of ["3","5","7"]){
    const {from,to}=select(p);
    assert.equal(summarize({days:{}},from,to).days.length,Number(p));
  }
  assert.equal(select("month").from,"2026-11-17");
  assert.equal(select("quarter").from,"2026-09-17");
  assert.equal(select("all").from,"2026-07-18");
  assert.deepEqual(select("previous"),{from:"2026-11-01",to:"2026-11-30"});
  assert.equal(datesFor("previous","2027-01-03","2026-01-01").from,"2026-12-01");
  assert.equal(datesFor("month","2024-03-31","2024-01-01").from,"2024-03-01");
  assert.equal(datesFor("yesterday","2024-03-01","2024-01-01").from,"2024-02-29");
});
test("Each category keeps its own count, including empty days and interval boundaries",()=>{
  const data={days:{"2026-12-03":{web:2,game:5,visitors:7},"2026-12-01":{game:2,characters:8,visitors:5},"2026-12-04":{web:80}}};
  assert.deepEqual(summarize(data,"2026-12-01","2026-12-03"),{
    days:["2026-12-03","2026-12-02","2026-12-01"],
    totals:{web:2,game:7,characters:8,visitors:12}
  });
});
test("Reject cross-origin, automated and opted-out visits without calling MySQL",async()=>{
  for(const changes of [{origin:"https://other.invalid"},{"sec-fetch-site":"cross-site"},{dnt:"1"},{"sec-gpc":"1"},
    {"user-agent":"Googlebot"},{"x-daily-visit":"0"},{authorization:"Bearer test"},{"content-length":"60"}]){
    const headers={origin:"https://blackout-wow.com","x-daily-visit":"1","sec-fetch-site":"same-origin",...changes};
    const result=await POST(new Request("https://blackout-wow.com/api/visits",{method:"POST",headers}));
    assert.equal(result.status,403);
  }
});
test("Only a missing routine can trigger setup mode, never a timeout or denied owner",()=>{
  assert.equal(pendingSetup({code:"ER_SP_DOES_NOT_EXIST"}),true);
  assert.equal(pendingSetup({code:"ER_PROCACCESS_DENIED_ERROR"}),true);
  for (const code of ["ETIMEDOUT","ECONNRESET","forbidden",undefined])assert.equal(pendingSetup({code}),false);
});
test("Visits collected before SQL activation stay distinct from registrations",()=>{
  const data={days:{"2026-12-10":{visitors:5,web:10}},starts:{visitors:"2026-12-10"}};
  mergeVisits(data,{"2026-12-09":1,"2026-12-10":2});
  assert.equal(data.starts.visitors,"2026-12-09");
  assert.deepEqual(summarize(data,"2026-12-09","2026-12-10").totals,{web:10,game:0,characters:0,visitors:8});
});
