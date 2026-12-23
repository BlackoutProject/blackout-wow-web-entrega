// Run with node --conditions=react-server --import tsx scripts/check-vote-browser.mjs [base URL].
// No account, ledger or external directory traffic reaches production.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {existsSync} from "node:fs";
import {webLedger} from "../src/lib/voting/web-ledger.ts";
import {voteDirectory} from "../src/lib/voting/directory.ts";
import {verifyVoteAccounting} from "./verify-vote-accounting.mjs";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || "playwright-core");
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const base = new URL(process.argv[2] || "http://127.0.0.1:4197").origin;
const browser = await chromium.launch({executablePath:process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined),headless:true});
const errors=[];
try {
  for (const [width,lang,popups] of [[1280,"es",true],[390,"es"],[1366,"en"],[320,"pt"]]) {
    const files=new Map();
    const store={
      async read(k){return structuredClone(files.get(k)??{ledger:{version:1,accounts:{}},etag:"0"});},
      async replace(k,ledger,etag){
        if((files.get(k)?.etag??"0")!==etag)return false;
        files.set(k,{ledger,etag:String(Number(etag)+1)});
        return true;
      }
    };
    const configs={xtremetop100:{voteUrl:"https://www.xtremetop100.com/in.php?site=1132379044&postback={token}"}};
    const ledger=webLedger(store,undefined,configs);
    const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"});
    await context.addCookies([{name:"lang",value:lang,url:base}]);
    await context.addInitScript(allowPopups=>{
      if (location.pathname==="/votar") {
        localStorage.setItem("blackout_wow_auth",JSON.stringify({accessToken:"isolated",refreshToken:null,portalRole:"PLAYER"}));
        if(!allowPopups)window.open=()=>null;
      }
    },!!popups);
    const posts=[], visits=[];
    let outage=!popups;
    const stalled=Promise.withResolvers();
    let stall=!!popups;
    await context.route("**/*",async route=>{
      const req=route.request(), url=new URL(req.url());
      if (url.pathname==="/api/v1/me/game-account")return route.fulfill({json:{username:"test",accountId:1,portalRole:"PLAYER"}});
      if (url.pathname==="/api/vote-coins") {
        assert.equal(req.headers().authorization,"Bearer isolated");
        assert.equal(req.method(),"GET","No client write to the wallet");
        if(outage)return route.fulfill({status:503,json:{code:"temporarily_unavailable"}});
        return route.fulfill({json:await ledger.balance("1")});
      }
      if(url.pathname.startsWith("/api/voting/start/")){
        assert.equal(req.method(),"POST");
        assert.equal(req.headers().authorization,"Bearer isolated");
        const data=await ledger.start("1",url.pathname.split("/").pop());
        posts.push(data);
        return route.fulfill({json:data});
      }
      // Fragments such as #vote only reach the browser. Never contact the real directories.
      if(posts.some(p=>p.url===url.href)||voteDirectory.some(s=>[s.url.split("#")[0],s.listing].includes(url.href))){
        visits.push(url.href);
        assert.equal(req.headers().authorization,undefined);
        if(stall && url.hostname==="privateserverindex.com"){await stalled.promise;return route.abort().catch(()=>{});}
        return route.fulfill({contentType:"text/html",body:"Test directory"});
      }
      if(url.origin!==base||req.method()!=="GET"||url.pathname.startsWith("/api/")||req.headers().authorization)return route.abort();
      return route.continue();
    });
    const page=await context.newPage();
    page.setDefaultTimeout(14000);
    page.on("pageerror",error=>errors.push(error.message));
    const card=key=>page.locator('[data-provider="'+key+'"]');
    const waitForCoin=async key=>page.locator('[data-provider="'+key+'"][data-cooldown=true]').waitFor();
    const wallet=page.locator('#votos section:has(header [aria-live="polite"])');
    const amount=()=>wallet.locator('[aria-live="polite"] strong').innerText();
    const siteCount=voteDirectory.length;
    const enabled=()=>page.locator("[data-provider]:enabled").count();
    await page.goto(base+"/votar",{waitUntil:"domcontentloaded"});
    await card("topg").waitFor();
    const checkDirectory=async()=>{
      const cards=page.locator("#votos [data-provider]");
      const siteLabel={es:"sitios para votar",en:"voting sites",pt:"sites para votar"}[lang];
      assert.equal(await page.locator("#vote-sites-title").textContent(), `${await cards.count()} ${siteLabel}`);
      assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.provider)),voteDirectory.map(site=>site.key));
      assert.equal(await cards.evaluateAll(nodes=>new Set(nodes.map(n=>n.parentElement.parentElement)).size),1,
        "All voting sites belong to one grid, including those on cooldown");
      assert.equal(await page.locator("#slow-directories").count(),0);
    };
    await checkDirectory();
    if(outage) {
      const retry=page.locator("#votos section[aria-label] [role=status] button");
      await retry.waitFor();
      outage=false;
      await retry.click();
    }
    await wallet.locator('[aria-live="polite"] strong',{hasText:/^0$/}).waitFor();
    assert.equal(await enabled(),siteCount);
    const vote=card("xtremetop100");
    for (const site of (popups ? voteDirectory : voteDirectory.filter(s=>s.key==="xtremetop100"))) {
      const opened=popups ? context.waitForEvent("page") : null;
      await card(site.key).click();
      if(popups) {
        const tab=await opened;
        if(site.key==="privateserverindex"){
          await tab.getByText("La página tarda en responder").waitFor({timeout:18000});
          assert.equal(await tab.getByRole("link",{name:"Reintentar"}).getAttribute("href"),site.url);
          stall=false;stalled.resolve();
          await tab.getByRole("link",{name:"Reintentar"}).click();
        }
        await tab.getByText("Test directory").waitFor();
        assert.equal(tab.url(),site.key==="xtremetop100"?posts[0].url:site.url);
        assert.equal(await tab.evaluate(()=>window.opener),null);
        await tab.close();
      }else{
        const retry=wallet.locator('a[target="_blank"]');
        await retry.waitFor();
        assert.equal(await retry.getAttribute("href"),posts[0].url);
      }
      assert.equal(await amount(),"0");
      assert.equal((await ledger.balance("1")).balance,"0");
    }
    assert.equal(posts.length,1);
    assert.equal(await vote.getAttribute("data-cooldown"),"false");
    assert.ok((await vote.innerText()).includes({es:"Por confirmar",en:"Pending",pt:"Pendente"}[lang]));
    const token=new URL(posts[0].url).searchParams.get("postback");
    await page.reload({waitUntil:"domcontentloaded"});
    await wallet.locator('[aria-live="polite"] strong',{hasText:/^0$/}).waitFor();
    assert.equal(await amount(),"0","A return from the site is insufficient");
    const proof={token,eventId:token,votedAt:null};
    await ledger.confirm("xtremetop100",proof);
    await ledger.confirm("xtremetop100",proof);
    await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await waitForCoin("xtremetop100");
    assert.equal(await vote.isDisabled(),true);
    assert.equal(await amount(),"1");
    assert.equal(await enabled(),siteCount-1);
    assert.equal((await ledger.balance("2")).balance,"0");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    await verifyVoteAccounting(store);
    assert.deepEqual(errors,[]);
    console.log("PASS",width,lang,"opening/return never credits, one verified reward, expiry timer, no overflow");
    if(process.env.VOTE_QA_OUTPUT)await page.locator('#votos').screenshot({path:process.env.VOTE_QA_OUTPUT+"/"+width+".png",animations:"disabled"});
    await context.close();
  }
} finally {await browser.close();}
