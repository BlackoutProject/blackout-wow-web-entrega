import {mergeVisits,pendingSetup} from "../src/lib/activity-visits.ts";
import test from "node:test";
import mysql from "mysql2/promise";
import assert from "node:assert/strict";
import {GET} from "../src/app/api/account/activity/route.ts";
import {POST} from "../src/app/api/visits/route.ts";
import {publicPage} from "../src/lib/public-page.ts";
import {activityCSV,calendarMonths,dailyValue, datesFor, firstReportedDay, periodReport, summarize, trend} from "../src/lib/activity.ts";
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
  assert.deepEqual(select("thisMonth"),{from:"2026-12-01",to:"2026-12-16"});
  assert.deepEqual(select("previous"),{from:"2026-11-01",to:"2026-11-30"});
  assert.equal(datesFor("previous","2027-01-03","2026-01-01").from,"2026-12-01");
  assert.equal(datesFor("month","2024-03-31","2024-01-01").from,"2024-03-01");
  assert.equal(datesFor("yesterday","2024-03-01","2024-01-01").from,"2024-02-29");
});
test("Each category keeps its own count, including empty days and interval boundaries",()=>{
  const data={days:{"2026-12-03":{web:2,game:5,visitors:7},"2026-12-01":{game:2,characters:8,visitors:5},"2026-12-04":{web:80}}};
  assert.deepEqual(summarize(data,"2026-12-01","2026-12-03"),{
    days:["2026-12-03","2026-12-02","2026-12-01"],
    totals:{web:2,game:7,characters:8,visitors:12,views:0}
  });
});
test("Reject cross-origin, automated and opted-out visits without calling MySQL",async()=>{
  for(const changes of [{origin:"https://other.invalid"},{"sec-fetch-site":"cross-site"},{dnt:"1"},{"sec-gpc":"1"},
    {"user-agent":"Googlebot"},{"x-daily-visit":"0"},{"x-page-view":"2"},{"x-page-view":"1","x-daily-visit":"2"},{authorization:"Bearer test"},{"content-length":"60"}]){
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
  assert.deepEqual(summarize(data,"2026-12-09","2026-12-10").totals,{web:10,game:0,characters:0,visitors:8,views:0});
});
test("Visit history and page views keep separate coverage and count zero only after measurement starts",()=>{
  const data={days:{"2026-12-16":{visitors:4},"2026-12-17":{visitors:3,views:12}},starts:{visitors:"2026-12-16",views:"2026-12-17"}};
  const {days,totals}=summarize(data,"2026-12-01","2026-12-18");
  assert.equal(totals.visitors,7);
  assert.equal(totals.views,12);
  assert.equal(dailyValue(data,"2026-12-15","visitors"),null);
  assert.equal(dailyValue(data,"2026-12-16","views"),null);
  assert.equal(dailyValue(data,"2026-12-18","visitors"),0);
  assert.deepEqual(trend(data,days,"views").bars.map(d=>d.value),[12,0]);
});
test("Long histories group by calendar month, including partial months and empty days",()=>{
  const data={days:{"2026-11-15":{game:1},"2026-12-16":{game:2},"2026-12-17":{game:3},"2027-01-31":{game:4}},starts:{game:"2026-11-15"}};
  const {days}=summarize(data,"2026-09-01","2027-01-31");
  const {bars,monthly}=trend(data,days,"game");
  assert.equal(monthly,true);
  assert.deepEqual(bars.map(d=>d.value),[1,5,4]);
});
test("One page per request, one daily browser on first visit, compatible with older tabs",async t=>{
  const before=process.env;
  const calls=[];
  t.mock.method(mysql,"createConnection",async()=>({
    execute:async(...args)=>{calls.push(args)},query:async(...args)=>{calls.push(args)},end:async()=>{}
  }));
  process.env={...before,ARMORY_ENABLED:"true",ARMORY_DB_HOST:"localhost",ARMORY_DB_PORT:"3306",
    BLACKOUT_MYSQL_TLS_PROFILE:"",ARMORY_DB_USER:"test",ARMORY_DB_PASSWORD:"mock"};
  try {
    for(const flags of [{"x-page-view":"1","x-daily-visit":"1"},{"x-page-view":"1","x-daily-visit":"0"},{"x-daily-visit":"1"}]){
      const headers={origin:"https://blackout-wow.com","sec-fetch-site":"same-origin",...flags};
      const response=await POST(new Request("https://blackout-wow.com/api/visits",{method:"POST",headers}));
      assert.equal(response.status,204);
    }
    assert.deepEqual(calls,[
      ["CALL blackout_armory.record_page_view(?)",[1]],
      ["CALL blackout_armory.record_page_view(?)",[0]],
      ["CALL blackout_armory.record_daily_visit()"],
    ]);
  } finally {process.env=before}
});

test("Full history shows independent coverage and all days even when the last week is small",()=>{
  const data={checkedAt:"2026-12-17T17:00:00Z",
    starts:{web:"2026-07-18",game:"2026-02-01",characters:"2026-11-06",visitors:"2026-12-16",views:"2026-12-17"},
    days:{
      "2026-02-01":{game:32},"2026-07-18":{web:1096},"2026-11-06":{characters:562},
      "2026-12-11":{web:6,characters:11},"2026-12-12":{web:4,characters:6},
      "2026-12-13":{web:6,characters:7},"2026-12-14":{web:5,characters:7},
      "2026-12-15":{web:4,characters:3},"2026-12-16":{visitors:4,web:4,characters:6},
      "2026-12-17":{visitors:3,web:2,characters:5,views:17}
    }};
  const from=firstReportedDay(data), to="2026-12-17";
  assert.equal(from,"2026-07-18");
  const report=periodReport(data,from,to);
  assert.equal(report.days.length,153);
  assert.equal(report.days.at(-1),from);
  assert.deepEqual(report.columns,[
    {from:"2026-12-17",to,total:17},{from,to,total:1127},{from:"2026-11-06",to,total:607}
  ]);
  const week=periodReport(data,"2026-12-11",to);
  assert.deepEqual(week.columns.map(c=>c.total),[17,31,45]);
  assert.equal(week.days.length,7);
  const oct=periodReport(data,"2026-10-01","2026-10-31");
  assert.deepEqual(oct.columns,[null,{from:"2026-10-01",to:"2026-10-31",total:0},null]);
  assert.equal(periodReport(data,"2000-01-01",to).days.length,153);
  const incomplete={...data,visitsIncomplete:true};
  assert.equal(periodReport(incomplete,from,to).columns[0].total,17);
  assert.equal(dailyValue(incomplete,to,"visitors"),null);
  assert.equal(dailyValue(incomplete,to,"web"),2);
});

test("Web visits count every page load and reload, never the older daily browser totals",()=>{
  const data={checkedAt:"2026-12-18T18:00:00Z",
    starts:{web:"2026-07-18",game:"2026-07-18",characters:"2026-11-06",visitors:"2026-12-16",views:"2026-12-17"},
    days:{"2026-12-16":{visitors:4},"2026-12-17":{visitors:3,web:2,characters:5,views:20},
      "2026-12-18":{visitors:1,views:5}}};
  const webVisits=(from,to)=>periodReport(data,from,to).columns[0];
  assert.equal(webVisits("2026-12-16","2026-12-16"),null);
  assert.deepEqual(webVisits("2026-07-18","2026-12-18"),{from:"2026-12-17",to:"2026-12-18",total:25});
  assert.equal(webVisits("2026-12-17","2026-12-17").total,20);
  data.days["2026-12-18"].views++;
  assert.equal(webVisits("2026-12-18","2026-12-18").total,6);
  assert.equal(webVisits("2026-07-18","2026-12-18").total,26);
});

test("Monthly drilldown, selected totals and daily download agree across New Year",()=>{
  const data={checkedAt:"2027-01-03T09:00:00Z",
    starts:{web:"2026-07-18",game:null,characters:"2026-12-30",visitors:"2026-12-26",views:"2027-01-02"},
    days:{"2026-12-27":{web:98},"2026-12-29":{visitors:9,web:1},"2026-12-31":{web:2,characters:8},
      "2027-01-01":{web:1},"2027-01-02":{views:6},"2027-01-03":{web:3,characters:5,views:4}}};
  const {days,columns}=periodReport(data,"2026-12-29","2027-01-03");
  const groups=calendarMonths(data,days);
  assert.deepEqual(groups.map(g=>g.key),["2027-01","2026-12"]);
  assert.deepEqual(groups.flatMap(g=>g.days),days);
  assert.deepEqual(groups.map(g=>g.columns.map(c=>c?.total??null)),[[10,4,5],[null,3,8]]);
  assert.deepEqual(columns.map(c=>c.total),[10,7,13]);
  assert.equal(groups[0].columns[0].from,"2027-01-02");
  const csv=activityCSV(data,days,["Day","Views","Accounts","Characters"]);
  assert.ok(csv.includes("2026-12-29;;1;\r\n"));
  assert.ok(csv.includes("2027-01-02;6;0;0\r\n"));
  assert.equal(csv.includes("2026-12-27"),false);
});

test("Analytics uses generic Blackout routes without sensitive links or character identifiers",()=>{
  const base="https://blackout-wow.com";
  assert.equal(publicPage(base+"/cuenta?next=abc#actividad"),base+"/cuenta");
  assert.equal(publicPage(base+"/armeria/personaje/new/345?tab=stats"),base+"/armeria/personaje");
  assert.equal(publicPage(base+"/armeria/clasificaciones/"),base+"/armeria/clasificaciones");
  for(const path of ["/restablecer?code=x","/api/visits","/dashboard/productos","/unexpected","/tienda/return"]) {
    assert.equal(publicPage(base+path),null);
  }
  assert.equal(publicPage("https://example.com/"),null);
  assert.equal(publicPage("bad"),null);
});

test("All time and month totals include each measured day, with independent coverage dates",()=>{
  const data={checkedAt:"2026-12-18T16:00:00Z",
    starts:{web:"2026-07-18",game:null,characters:"2026-11-06",visitors:"2026-12-16",views:"2026-12-17"},
    days:{"2026-07-18":{web:1121},"2026-11-06":{characters:595},
      "2026-12-16":{visitors:4,web:4,characters:6},
      "2026-12-17":{views:74,web:3,characters:7},"2026-12-18":{views:29,web:2,characters:2}}};
  const today="2026-12-18";
  const report=(preset)=>{
    const {from,to}=datesFor(preset,today,firstReportedDay(data));
    return periodReport(data,from,to);
  };
  const totals=r=>r.columns.map(cell=>cell?.total??null);
  const dec=report("thisMonth");
  assert.deepEqual(totals(dec),[103,9,15]);
  assert.deepEqual(dec.columns[0],{from:"2026-12-17",to:today,total:103});
  assert.deepEqual(totals(report("today")),[29,2,2]);
  assert.deepEqual(totals(report("yesterday")),[74,3,7]);
  assert.deepEqual(totals(report("previous")),[null,0,595]);
  for(const key of ["3","5","7","month"])assert.deepEqual(totals(report(key)),[103,9,15]);
  assert.deepEqual(totals(report("quarter")),[103,9,610]);
  const all=report("all");
  assert.deepEqual(totals(all),[103,1130,610]);
  assert.deepEqual(all.columns.map(entry=>entry.from),["2026-12-17","2026-07-18","2026-11-06"]);
  const months=calendarMonths(data,all.days);
  assert.deepEqual(months.map(totals),[[103,9,15],[null,0,595],[null,0,null],[null,0,null],[null,0,null],[null,1121,null]]);
  assert.deepEqual(months[0].columns,dec.columns);
  assert.equal(months[1].columns[2].from,"2026-11-06");
  assert.deepEqual(totals(periodReport(data,"2026-12-01","2026-12-15")),[null,0,0]);
  assert.equal(activityCSV(data,dec.days,["UTC","a","b","c"]).split("\r\n")[3],"2026-12-16;;4;6");
  data.days[today].views=50;
  assert.equal(totals(report("all"))[0],124);
});
