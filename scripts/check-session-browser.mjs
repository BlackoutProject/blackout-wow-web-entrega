// Exercise the real session gate in an isolated browser. Never contact an
// identity provider or send a vote. Only anonymous public assets reach base.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { voteDirectory } from "../src/lib/voting/directory.ts";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || "playwright-core");
const base = new URL(process.argv[2] || "http://127.0.0.1:4177").origin;
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const browser = await chromium.launch({executablePath:process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined),headless:true});

async function scenario(mode) {
  const noScripts=mode.startsWith("no-scripts");
  const ctx=await browser.newContext({javaScriptEnabled:!noScripts, locale:"es",
    reducedMotion:mode==="no-scripts-reduced"?"reduce":"no-preference",
    viewport:{width:390,height:844},serviceWorkers:"block"});
  try {
    await ctx.addCookies([{name:"lang",value:"es",url:base}]);
    const errors=[];
    let recovery=0, reads=0, refreshes=0, restored=false;
    const token="test-session";
    await ctx.addInitScript(({mode,token})=>{
      if (mode==="guest") return;
      localStorage.setItem("blackout_wow_auth",JSON.stringify({
        accessToken:token,refreshToken:mode==="expired"?null:"fixture-refresh",portalRole:"PLAYER"
      }));
      if(mode==="lock") navigator.locks.request("blackout-session-renewal",()=>new Promise(()=>{}));
    },{mode,token});
    await ctx.route("**/*",async route=>{
      const req=route.request(), url=new URL(req.url());
      const auth=req.headers().authorization;
      if(url.pathname==="/api/v1/auth/refresh"){
        refreshes++;
        return route.fulfill({json:{accessToken:"renewed",refreshToken:"fresh"}});
      }
      if(req.method()!=="GET") {errors.push("unexpected write");return route.abort();}
      if(url.pathname==="/api/v1/me/game-account"){
        if(mode==="hung") return;
        if(!restored && ["offline","fallback","denied"].includes(mode))return route.abort();
        if(["lock","expired","rotation","changed"].includes(mode) && auth==="Bearer "+token){
          if(mode==="changed")await req.frame().evaluate(()=>localStorage.setItem("blackout_wow_auth",
            JSON.stringify({accessToken:"renewed",refreshToken:"fresh"})));
          return route.fulfill({status:401,json:{}});
        }
        if(mode==="unlinked")return route.fulfill({status:409,json:{}});
        return route.fulfill({json:{username:"test",accountId:7}});
      }
      if(url.pathname==="/api/account/session"){
        recovery++;
        assert.equal(auth,"Bearer "+token);
        return route.fulfill({status:mode==="offline"?503:mode==="denied"?409:204});
      }
      if(url.pathname==="/api/vote-coins"){
        reads++;
        assert.equal(auth,["changed","rotation"].includes(mode)?"Bearer renewed":"Bearer "+token);
        return route.fulfill({json:{balance:"17",history:[],serverNow:new Date().toISOString(),
          providers:voteDirectory.map(({key})=>({key,nextVoteAt:null,verification:key==="vtop100"?"check":"click"}))}});
      }
      if(url.origin!==base||auth||url.pathname.startsWith("/api/"))return route.abort();
      return route.continue();
    });
    const page=await ctx.newPage();
    page.setDefaultTimeout(15500);
    page.on("pageerror",err=>errors.push(err.message));
    await page.goto(base+"/votar",{waitUntil:"domcontentloaded",timeout:35000});
    const cards=page.locator("main button[data-provider]");
    const warning=page.locator("main [role=alert]");
    if(noScripts){
      const retry=page.locator("main .session-startup-help a");
      await retry.waitFor({state:"visible"});
      assert.equal(await retry.getAttribute("href"),"/votar");
      await page.goto(base+"/login?next=%2Fvotar",{waitUntil:"domcontentloaded"});
      const loginRetry=page.locator("main .login-startup-help a:visible").first();
      await loginRetry.waitFor();
      const href=await loginRetry.getAttribute("href");
      assert.notEqual(href,null);
      assert.equal(new URL(href,page.url()).searchParams.get("next"),"/votar");
    }else if(mode==="guest"||mode==="expired"){
      await page.waitForURL(/\/login\?next=%2Fvotar/i);
      await page.locator("main input[type=password]").first().waitFor();
      assert.equal(refreshes,0);
    }else if(["denied","unlinked","lock"].includes(mode)){
      await warning.first().waitFor();
      assert.equal(refreshes,0);
      assert.equal(recovery,mode==="denied"?1:0);
    }else{
      if(mode==="offline"){
        await warning.first().waitFor();
        assert.equal(reads,0);
        restored=true;
        await page.evaluate(()=>window.dispatchEvent(new Event("online")));
      }
      await cards.first().waitFor();
      assert.equal(await cards.count(),voteDirectory.length);
      assert.equal(recovery,["offline","fallback","hung"].includes(mode)?1:0);
      assert.equal(refreshes,mode==="rotation"?1:0);
      await page.locator("main").getByText("17",{exact:true}).first().waitFor();
    }
    const blocked=noScripts||["denied","unlinked","lock","expired","guest"].includes(mode);
    if(blocked)assert.equal(await cards.count(),0);
    assert.equal(reads,blocked?0:1);
    assert.deepEqual(errors,[]);
    console.log("PASS",mode);
  } finally {await ctx.close();}
}
try {
  for (const pair of [["lock","no-scripts"],["fallback","hung"],["offline","rotation"],
    ["changed","expired"],["guest","denied"],["unlinked","no-scripts-reduced"]]) await Promise.all(pair.map(scenario));
} finally {await browser.close();}
