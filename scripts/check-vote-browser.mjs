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
    const network="b".repeat(64);
    const ledger=webLedger(store,undefined,{});
    const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"});
    await context.addCookies([{name:"lang",value:lang,url:base}]);
    await context.addInitScript(allowPopups=>{
      if (location.pathname==="/votar") {
        localStorage.setItem("blackout_wow_auth",JSON.stringify({accessToken:"isolated",refreshToken:null,portalRole:"PLAYER"}));
        if(!allowPopups)window.open=()=>null;
      }
    },!!popups);
    const posts=[];
    let outage=!popups;
    const stalled=Promise.withResolvers();
    let denyStart=width===390;
    let checkCount=0;
    await context.route("**/*",async route=>{
      const req=route.request(), url=new URL(req.url());
      if (url.pathname==="/api/v1/me/game-account")return route.fulfill({json:{username:"test",accountId:1,portalRole:"PLAYER"}});
      if (url.pathname==="/api/vote-coins") {
        assert.equal(req.headers().authorization,"Bearer isolated");
        assert.equal(req.method(),"GET","No client write to the wallet");
        if(popups)await stalled.promise;
        if(outage)return route.fulfill({status:503,json:{code:"temporarily_unavailable"}});
        return route.fulfill({json:await ledger.balance("1",network)});
      }
      if(url.pathname==="/api/voting/check/gamestop200"){
        assert.equal(req.method(),"POST");
        assert.equal(req.headers().authorization,"Bearer isolated");
        checkCount++;
        return route.fulfill({json:await ledger.balance("1",network)});
      }
      if(url.pathname.startsWith("/api/voting/start/")){
        assert.equal(req.method(),"POST");
        assert.equal(req.headers().authorization,"Bearer isolated");
        if(denyStart)return route.fulfill({status:409,json:{code:"network_pending"}});
        const data=await ledger.start("1",url.pathname.split("/").pop(),network);
        posts.push(data);
        return route.fulfill({json:data});
      }
      // Fragments such as #vote only reach the browser. Never contact the real directories.
      if(posts.some(p=>p.url===url.href)||voteDirectory.some(s=>[s.url.split("#")[0],s.listing].includes(url.href))){
        assert.equal(req.headers().authorization,undefined);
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
    const enabled=()=>page.locator("a[data-provider][href]").count();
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
    const open=async site=>{
      const opened=context.waitForEvent("page",{timeout:12000});
      await card(site.key).click();
      const tab=await opened;
      await tab.getByText("Test directory").waitFor({timeout:8000});
      assert.equal(tab.url(),site.url);
      assert.equal(await tab.evaluate(()=>window.opener),null);
      await tab.close();
      assert.equal(await card(site.key).locator("..").locator("a:not([target])").getAttribute("href"),site.url);
    };
    assert.equal(await enabled(),siteCount);
    const xtreme=voteDirectory.find(s=>s.key==="xtremetop100");
    // Open a page while the balance read is stalled or unavailable.
    if(outage)await page.locator("#votos section[aria-label] [role=status] button").waitFor();
    await open(xtreme);
    assert.equal(posts.length,0);
    stalled.resolve();
    if(outage) {
      const retry=page.locator("#votos section[aria-label] [role=status] button");
      await retry.waitFor();
      outage=false;
      await retry.click();
    }
    await wallet.locator('[aria-live="polite"] strong',{hasText:/^0$/}).waitFor();
    const game=voteDirectory.find(s=>s.key==="gamestop200"),vote=card(game.key);
    for(const key of ["topg","gtop100"]){
      const label={es:"Sin puntos",en:"No points",pt:"Sem pontos"}[lang];
      assert.ok((await card(key).innerText()).includes(label));
      assert.ok((await card(key).getAttribute("aria-label")).includes(label));
      assert.equal(await card(key).getAttribute("data-reward"),"none");
    }
    const jump=wallet.locator('a[href="#vote-gamestop200"]');
    await jump.click();
    assert.equal(await vote.getAttribute("data-reward"),"verified");
    assert.equal(await vote.getAttribute("id"),"vote-gamestop200");
    assert.equal(posts.length,0,"Showing the reward site must not start a vote");
    if(denyStart){
      await open(game);
      await vote.locator("..").locator('[role=status]').waitFor();
      assert.equal(await amount(),"0");
      denyStart=false;
    }
    for (const site of (popups ? voteDirectory : [game])) {
      await open(site);
      assert.equal(await amount(),"0");
      assert.equal((await ledger.balance("1",network)).balance,"0");
    }
    await vote.locator("..").getByRole("button").waitFor();
    assert.equal(posts.length,1);
    assert.equal(await vote.getAttribute("data-cooldown"),"false");
    assert.ok((await vote.innerText()).includes({es:"Por confirmar",en:"Pending",pt:"Pendente"}[lang]));
    await page.reload({waitUntil:"domcontentloaded"});
    await wallet.locator('[aria-live="polite"] strong',{hasText:/^0$/}).waitFor();
    assert.equal(await amount(),"0","A return from the site is insufficient");
    // Exercise the button while the directory is still waiting. Once a receipt
    // arrives on focus or an automatic poll, the button is correctly removed.
    const manualCheck=page.waitForResponse(r=>new URL(r.url()).pathname==="/api/voting/check/gamestop200");
    await vote.locator("..").getByRole("button").click();
    await manualCheck;
    assert.equal(await amount(),"0","A manual check without a receipt cannot grant a point");
    const {token}=[...files.values()].flatMap(({ledger})=>Object.values(ledger.accounts))
      .map(w=>w.pending?.gamestop200).find(Boolean);
    const proof={token,eventId:token,votedAt:null};
    await ledger.confirm(game.key,proof);
    await ledger.confirm(game.key,proof);
    await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await waitForCoin(game.key);
    assert.ok(checkCount>0);
    assert.equal(await amount(),"1");
    assert.equal(await enabled(),siteCount);
    await open(game);
    assert.equal(posts.length,1,"Reopening during cooldown cannot start a second reward");
    assert.equal(await amount(),"1");
    assert.equal((await ledger.balance("2")).balance,"0");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    await verifyVoteAccounting(store);
    assert.deepEqual(errors,[]);
    console.log("PASS",width,lang,"opening/return never credits, one verified reward, expiry timer, no overflow");
    if(process.env.VOTE_QA_OUTPUT)await page.locator('#votos').screenshot({path:process.env.VOTE_QA_OUTPUT+"/"+width+".png",animations:"disabled"});
    await context.close();
  }
} finally {await browser.close();}
