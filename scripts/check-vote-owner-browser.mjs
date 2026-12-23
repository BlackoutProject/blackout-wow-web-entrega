// Run with node --conditions=react-server --import tsx scripts/check-vote-owner-browser.mjs [base URL].
// No account, ledger or external directory traffic reaches production.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {existsSync} from "node:fs";
import {webLedger} from "../src/lib/voting/web-ledger.ts";
import {voteDirectory} from "../src/lib/voting/directory.ts";
import {verifyGTop100} from "../src/lib/voting/protocol.ts";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || "playwright-core");
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const base = new URL(process.argv[2] || "http://127.0.0.1:4197").origin;
const browser = await chromium.launch({executablePath:process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined),headless:true});
const errors=[];
try {
  for (const [width,lang] of [[1280,"es"],[390,"en"],[320,"pt"]]) {
    const files=new Map();
    const store={
      async read(k){return structuredClone(files.get(k)??{ledger:{version:1,accounts:{}},etag:"0"});},
      async replace(k,ledger,etag){
        if((files.get(k)?.etag??"0")!==etag)return false;
        files.set(k,{ledger,etag:String(Number(etag)+1)});
        return true;
      }
    };
    const network="b".repeat(64);
    const ledger=webLedger(store,undefined,{});
    const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"});
    await context.addCookies([{name:"lang",value:lang,url:base}]);
    await context.addInitScript(()=>localStorage.setItem("blackout_wow_auth",JSON.stringify({accessToken:"isolated",refreshToken:null,portalRole:"PLAYER"})));
    let owner=true;
    const url="/api/voting/connections";
    await context.route("**/*",async route=>{
      const req=route.request(),u=new URL(req.url());
      if(u.pathname==="/api/v1/me/game-account")return route.fulfill({json:{username:"test",accountId:1,portalRole:"PLAYER",characters:[]}});
      if(u.pathname==="/api/account/status")return route.fulfill({json:{checkedAt:Math.floor(Date.now()/1000),canViewActivity:owner,ban:null,vipLevel:1,gmLevel:0,highestLevel:255,playedSeconds:50}});
      if(u.pathname==="/api/vote-coins")return route.fulfill({json:await ledger.balance("1",network)});
      if(u.pathname===url){
        assert.equal(req.headers().authorization,"Bearer isolated");
        return route.fulfill({json:req.method()==="POST"?await ledger.configure("1",req.postDataJSON()):await ledger.connections()});
      }
      if(u.origin!==base||req.method()!=="GET"||u.pathname.startsWith("/api/")||req.headers().authorization)return route.abort();
      return route.continue();
    });
    const page=await context.newPage();
    page.setDefaultTimeout(13000);
    page.on("pageerror",error=>errors.push(error.message.slice(0,200)));
    await page.goto(base+"/cuenta",{waitUntil:"domcontentloaded"});
    const panel=page.locator("#conexiones-voto");
    const toggle=panel.locator(":scope > button");
    await toggle.waitFor();
    await toggle.click();
    await panel.getByText("PrivateServerHub",{exact:true}).waitFor();
    for(const {name} of voteDirectory)assert.equal(await panel.getByText(name,{exact:true}).count(),1);
    await panel.getByText("TopG",{exact:true}).click();
    await panel.locator("form button").click();
    const callback=new URL(await panel.locator("input[readonly]").inputValue());
    assert.match(callback.searchParams.get("key"),/^[a-f0-9]{64}$/);
    assert.equal(callback.pathname,"/api/voting/callback/topg");
    await panel.locator("form button[type=submit]").click();
    await panel.locator('[data-state=pilot]').waitFor();
    assert.equal((await ledger.balance("2")).providers.find(s=>s.key==="topg").verifiable,false);
    await panel.getByText("GTop100",{exact:true}).click();
    const key="isolated-qa-credential-for-an-offline-listing";
    await panel.locator("input[type=password]").fill(key);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    await panel.locator("form button[type=submit]").click();
    await panel.locator('a[href="/votar#vote-gtop100"]').waitFor();
    const pending=await ledger.start("1","gtop100");
    const pingUsername=new URL(pending.url).searchParams.get("pingUsername");
    const config=await ledger.callbackConfig("gtop100");
    await ledger.confirm("gtop100",verifyGTop100(config,new URLSearchParams({pingUsername,pingbackkey:key,Successful:"0"})),config.generation);
    await panel.locator(":scope > div").first().locator("button").click();
    await panel.locator('[data-state=live]').waitFor();
    assert.equal((await ledger.balance("2")).providers.find(s=>s.key==="gtop100").verifiable,true);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    if(process.env.VOTE_QA_OUTPUT)await panel.screenshot({path:process.env.VOTE_QA_OUTPUT+"/owner-"+width+".png",animations:"disabled"});
    owner=false;
    await page.reload({waitUntil:"domcontentloaded"});
    await page.locator("#my-account-state").waitFor();
    await page.locator('section[aria-labelledby="my-account-state"][aria-busy=false]').waitFor();
    assert.equal(await panel.count(),0);
    assert.deepEqual(errors,[]);
    console.log("PASS owner",width,lang,"all 11 statuses, private setup, pilot, confirmation and non-owner isolation");
    await context.close();
  }
} finally {await browser.close();}
