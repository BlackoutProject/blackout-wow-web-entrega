/** Browser regression for a login form hydrating after AuthProvider.
 * Requires playwright-core and an isolated browser. Never send a login to a server.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { voteDirectory } from "../src/lib/voting/directory.ts";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const base = new URL(process.argv[2] || "http://127.0.0.1:4196").origin;
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const executablePath = process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined);
const browser = await chromium.launch({executablePath, headless: true});
try {
  for (const [i,lang] of ["es","en","pt","es","en","es","en","pt"].entries()) {
    const mobile = i % 2 === 1;
    const context = await browser.newContext({serviceWorkers:"block", viewport: mobile ? {width:375,height:812} : {width:1320,height:840}});
    try {
      await context.addCookies([{name:"lang",value:lang,url:base}]);
      if (i===3) await context.addInitScript(()=>Object.defineProperty(window,"localStorage",{get(){throw new Error("blocked storage");}}));
      const page = await context.newPage();
      const errors = [], calls = [], blocked = [], recovery = [], verified = [];
      const rejection = i === 1 ? {status:401,json:{message:"Unauthorized"}} :
        i === 2 ? {status:429,json:{message:"Too many requests"}} :
        i === 4 ? {status:500,json:{error:"Error interno",detail:"Database unavailable"}} :
        {status:500,json:{error:"Error interno",detail:"Bad credentials"}};
      const shouldRecover = i !== 2 && i !== 4;
      page.on("pageerror",err=>errors.push(err.message));
      let release;
      const response = new Promise(resolve=>{ release=resolve; });
      await context.route("**/*",async route=>{
        const req=route.request(), url=new URL(req.url());
        if (url.pathname==="/api/v1/auth/login" && req.method()==="POST") {
          calls.push(req.postDataJSON());
          if (calls.length===1) {
            await response;
            return route.fulfill(rejection);
          }
          if (i===6 && calls.length===2) return route.fulfill(rejection);
          return route.fulfill({status:200,json:{accessToken:"fixture-only"}});
        }
        if (i>=5 && req.method()==="POST" && ["/api/v1/auth/forgot-password","/api/v1/auth/reset-password"].includes(url.pathname)) {
          if(i===7 && !recovery.length && !recovery.failed) {
            recovery.failed = true;
            return route.fulfill({status:503,json:{message:"Private mail details"}});
          }
          if (i===7 && req.postDataJSON().code==="expired") {
            return route.fulfill({status:400,json:{message:"Private reset details"}});
          }
          recovery.push([url.pathname,req.postDataJSON()]);
          return route.fulfill({status:200,json:{message:"OK"}});
        }
        if (req.method()!=="GET") { blocked.push(req.method()); return route.abort(); }
        if (url.pathname === "/api/v1/me/game-account" || url.pathname === "/api/vote-coins") {
          if (req.headers().authorization !== "Bearer fixture-only" || calls.length !== (i===6 ? 3 : 2)) {
            blocked.push("unexpected account request");
            return route.abort();
          }
          verified.push(url.pathname);
          const json = url.pathname.endsWith("/game-account") ?
            {accountId:1024,username:"TestUser",characterCount:0,online:false,portalRole:"USER"} :
            {balance:"37",history:[],serverNow:new Date().toISOString(),providers:voteDirectory.map(({key})=>({key,nextVoteAt:null,verification:key==="vtop100"?"check":"click"}))};
          return route.fulfill({status:200,json});
        }
        if (url.origin!==base || url.pathname.startsWith("/api/")) return route.abort();
        if (i===4 && req.resourceType()==="script" && url.pathname.includes("/login/")) await new Promise(resolve=>setTimeout(resolve,750));
        return route.continue();
      });
      const path=mobile?"/login?next=%2Fvotar":"/login";
      await page.goto(base+path,{waitUntil:"domcontentloaded",timeout:35000});
      const submit=page.locator(".auth-form-panel button[type=submit]");
      await page.locator(".auth-form-panel button[type=submit]:enabled").waitFor({timeout:15000});
      // Next can briefly keep a second copy of the streamed form inside a
      // hidden container. Check the visible form, then wait for that copy to go.
      assert.equal(await page.locator(".auth-form-panel form:visible .login-startup-help").count(),0);
      await page.locator(".login-startup-help").waitFor({state:"detached",timeout:5000});
      assert.equal(await submit.count(),1);
      assert.equal(await submit.isEnabled(),true);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
      // Emulate password managers which do not dispatch an input/change event.
      await page.evaluate(()=>{
        document.querySelector("#login-username").value=" TestUser ";
        document.querySelector("#login-password").value=" synthetic-Test ";
      });
      if (mobile) await page.locator("#login-password").press("Enter");
      else await submit.click();
      await page.locator(".auth-form-panel form[aria-busy=true] button[type=submit]:disabled").waitFor({timeout:5000});
      await page.locator(".auth-form-panel form").evaluate(f=>f.requestSubmit());
      release();
      const notice = page.locator(".auth-form-panel [role=alert]");
      await notice.waitFor({timeout:6000});
      assert.deepEqual(calls,[{username:"TestUser",password:" synthetic-Test "}]);
      assert.equal(await submit.isEnabled(),true);
      assert.doesNotMatch(await notice.innerText(),/auth\.|Error interno|Bad credentials|Database unavailable|servidores están ocupados/i);
      assert.ok((await notice.innerText()).includes("LOGIN-"+rejection.status));
      const recoverLink = notice.locator('a[href^="/recuperar"]');
      assert.equal(await recoverLink.count(), Number(shouldRecover));
      const next = mobile ? "?next=%2Fvotar" : "";
      assert.equal(await page.locator('.auth-form-panel a[href^="/recuperar"]').getAttribute("href"),"/recuperar"+next);
      if (lang==="es") assert.match(await notice.innerText(),/Recuperar contraseña/i);
      if (i===2) assert.match(await notice.innerText(),/Muitas tentativas/i);
      if (i===4) assert.match(await notice.innerText(),/account service/i);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
      if (i>=5) {
        const email = "fixture@example.invalid", code = "123456", newPassword = "Synthetic-Only17";
        await recoverLink.click();
        await page.waitForURL(base+"/recuperar"+next);
        await page.locator("#recover-email").fill(email);
        await page.locator("form:has(#recover-email) button[type=submit]").click();
        if(i===7) {
          await page.getByText(/MAIL-503/).waitFor();
          assert.doesNotMatch(await page.locator("body").innerText(),/Private mail details/);
          await page.locator("form:has(#recover-email) button[type=submit]").click();
        }
        await page.waitForURL(base+"/restablecer"+next);
        await page.locator("#reset-code").fill(code);
        assert.equal(await page.locator("#reset-email").inputValue(),email);
        await page.locator("#reset-password").fill(newPassword);
        const save = page.locator("form:has(#reset-code) button[type=submit]");
        await page.locator("#reset-confirm").fill("Other-password");
        await save.click();
        await page.locator("form:has(#reset-code) [role=alert]").waitFor();
        assert.equal(recovery.length,1);
        await page.locator("#reset-confirm").fill(newPassword);
        if (i===7) {
          await page.locator("#reset-code").fill("expired");
          await save.click();
          await page.getByText(/RESET-400/).waitFor();
          assert.doesNotMatch(await page.locator("body").innerText(),/Private reset details/);
          await page.locator("#reset-code").fill(code);
        } else {
          await page.locator("#reset-enter").check();
          await page.locator("#reset-username").fill(" TestUser ");
        }
        await save.click();
        if (i===6) await page.getByText(/LOGIN-500/).waitFor();
        if (i!==5) {
          await page.locator('a[href="/login'+next+'"]').last().click();
          await page.waitForURL(base+path);
          await page.locator("#login-username").fill("TestUser");
          await page.locator("#login-password").fill(newPassword);
        }
        assert.deepEqual(recovery.slice(),[
          ["/api/v1/auth/forgot-password",{email}],
          ["/api/v1/auth/reset-password",{email,code,newPassword}]
        ]);
      }
      if (i!==5) await submit.click();
      await page.waitForURL(base+(mobile?"/votar":"/cuenta"),{timeout:18000});
      const balance = page.locator(mobile?"#votos [aria-live=polite] strong":"#vote-coins [aria-live=polite] strong");
      await balance.filter({hasText:/^37$/}).first().waitFor({timeout:10000});
      if (!mobile) await page.locator("#vote-coins").getByText(/TestUser/).waitFor({timeout:5000});
      assert.ok(verified.includes("/api/v1/me/game-account") && verified.includes("/api/vote-coins"));
      assert.equal(calls.length,i===6 ? 3 : 2);
      if(i>=5) assert.deepEqual(calls[1],{username:"TestUser",password:"Synthetic-Only17"});
      assert.deepEqual(errors,[]);
      assert.deepEqual(blocked,[]);
      console.log("PASS",i+1,lang,path,rejection.status,i>=5?"recovery and reset":shouldRecover?"recovery link":"temporary failure","profile + balance");
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
