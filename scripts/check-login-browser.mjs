/** Browser regression for a login form hydrating after AuthProvider.
 * Requires playwright-core and an isolated browser. Never send a login to a server.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const base = new URL(process.argv[2] || "http://127.0.0.1:4196").origin;
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const executablePath = process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined);
const browser = await chromium.launch({executablePath, headless: true});
try {
  for (const [i,lang] of ["es","en","pt","es","en","es"].entries()) {
    const mobile = i % 2 === 1;
    const context = await browser.newContext({serviceWorkers:"block", viewport: mobile ? {width:375,height:812} : {width:1320,height:840}});
    try {
      await context.addCookies([{name:"lang",value:lang,url:base}]);
      if (i===3) await context.addInitScript(()=>Object.defineProperty(window,"localStorage",{get(){throw new Error("blocked storage");}}));
      const page = await context.newPage();
      const errors = [], calls = [], blocked = [];
      page.on("pageerror",err=>errors.push(err.message));
      let release;
      const response = new Promise(resolve=>{ release=resolve; });
      await context.route("**/*",async route=>{
        const req=route.request(), url=new URL(req.url());
        if (url.pathname==="/api/v1/auth/login" && req.method()==="POST") {
          calls.push(req.postDataJSON());
          if (calls.length===1) {
            await response;
            return route.fulfill({status:401,json:{message:"bad credentials"}});
          }
          return route.fulfill({status:200,json:{accessToken:"fixture-only"}});
        }
        if (req.method()!=="GET") { blocked.push(req.method()); return route.abort(); }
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
      await page.locator(".auth-form-panel [role=alert]").waitFor({timeout:6000});
      assert.deepEqual(calls,[{username:"TestUser",password:" synthetic-Test "}]);
      assert.equal(await submit.isEnabled(),true);
      await submit.click();
      await page.waitForURL(base+(mobile?"/votar":"/cuenta"),{timeout:18000});
      assert.equal(calls.length,2);
      assert.deepEqual(errors,[]);
      assert.deepEqual(blocked,[]);
      console.log("PASS",i+1,lang,path,"autofill, single request, rejection, retry, redirection");
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
