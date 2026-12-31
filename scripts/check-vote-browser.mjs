// Run with node --conditions=react-server --import tsx scripts/check-vote-browser.mjs [base URL].
// No account, ledger or external directory traffic reaches production.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {existsSync} from "node:fs";
import {webLedger} from "../src/lib/voting/web-ledger.ts";
import {voteDirectory} from "../src/lib/voting/directory.ts";
import {queueCopy} from "../src/lib/voting/wallet-copy.ts";
import {verifyVoteAccounting} from "./verify-vote-accounting.mjs";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || "playwright-core");
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const base = new URL(process.argv[2] || "http://127.0.0.1:4197").origin;
const browser = await chromium.launch({executablePath:process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined),headless:true});
const errors=[];
try {
  for (const [width,lang,popups] of [[1280,"es",true],[390,"es"],[1024,"pt"],[768,"en"],[1366,"en"],[320,"pt"],[360,"ru"],[390,"it"],[1280,"de"]]) {
    const files=new Map();
    const store={
      async read(k){return structuredClone(files.get(k)??{ledger:{version:1,accounts:{}},etag:"0"});},
      async replace(k,ledger,etag){
        if((files.get(k)?.etag??"0")!==etag)return false;
        files.set(k,{ledger,etag:String(Number(etag)+1)});
        return true;
      }
    };
    // The real API adds a reward mode after it reads the ledger.
    // This fixture exercises click credits without contacting any provider.
    const rawLedger=webLedger(store);
    const withMode=data=>({...data,providers:data.providers.map(site=>({...site,verification:"click"}))});
    const ledger={
      balance:async id=>withMode(await rawLedger.balance(id)),
      credit:async (id,body)=>withMode(await rawLedger.credit(id,body))
    };
    const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:"block"});
    await context.addCookies([{name:"lang",value:lang,url:base}]);
    await context.addInitScript(allowPopups=>{
      if (location.pathname==="/votar" || location.pathname==="/cuenta") {
        localStorage.setItem("blackout_wow_auth",JSON.stringify({accessToken:"isolated",refreshToken:null,portalRole:"PLAYER"}));
        if(!allowPopups)window.open=()=>null;
      }
    },!!popups);
    let mode=popups?"normal":"outage";
    const stalled=Promise.withResolvers();
    const verifyExpiry=Promise.withResolvers();
    const posts=[], visits=[];
    const postStarted=Promise.withResolvers(),firstRead=Promise.withResolvers(), delayedPost=Promise.withResolvers();
    await context.route("**/*",async route=>{
      const req=route.request(), url=new URL(req.url());
      if (url.pathname==="/api/v1/me/game-account")return route.fulfill({json:{username:"test",accountId:1,portalRole:"PLAYER"}});
      if (url.pathname==="/api/vote-coins") {
        assert.equal(req.headers().authorization,"Bearer isolated");
        if(req.method()==="GET"){
          if(mode==="outage")return route.fulfill({status:503,json:{code:"temporarily_unavailable"}});
          const data=await ledger.balance("1");
          if(mode==="gift"){
            data.award={kind:"gift",points:100,at:data.serverNow};
            data.balance=String(100+Number(data.balance));
          }
          if(mode==="openingGift"){
            data.award={kind:"opening",points:230,at:data.serverNow,giftAt:data.serverNow};
            data.balance="330";
          }
          if(mode==="queued" || mode==="allQueued" || mode==="noRecent") {
            data.balance=null;
            const pending=mode==="noRecent"?[]:mode==="queued"?voteDirectory.filter(site=>site.key==="topg"):voteDirectory;
            data.pendingCount=pending.length;
            data.recentBalance="0";
            data.recentHistory=pending.slice(-20).reverse().map((s,i)=>({
              id:String(pending.length-i),provider:s.name,at:data.serverNow,points:1,pending:true
            }));
            data.history=[];
            for(const provider of pending){
              const row=data.providers.find(s=>s.key===provider.key);
              row.nextVoteAt=new Date(Date.now()+21600000).toISOString();
              row.pending=true;
            }
          }
          const topg=data.providers.find(site=>site.key==="topg");
          if(mode==="expires") {
            topg.nextVoteAt=new Date(Date.parse(data.serverNow)+1300).toISOString();
            mode="checkingExpiry";
          } else if(mode==="checkingExpiry") {
            await verifyExpiry.promise;
          } else if(mode==="stale") {
            topg.nextVoteAt=null;
          }
          if(mode==="slow")await firstRead.promise;
          return route.fulfill({json:data}).catch(()=>{});
        }
        const body=req.postDataJSON();
        posts.push(body);
        if(mode==="queue"){
          const data=await ledger.balance("1");
          data.providers.find(s=>s.key==="topg").nextVoteAt=new Date(Date.now()+21600000).toISOString();
          mode="queued";
          return route.fulfill({status:202,json:{...data,code:"queued",credited:false,balance:null,pendingCount:1,history:[]}});
        }
        if(mode==="storage") return route.fulfill({status:503,json:{code:"credit_unavailable"}});
        if(mode==="outage" && body.provider==="topg")
          return route.fulfill({status:503,json:{code:"busy"}});
        const data=await ledger.credit("1",body);
        if(mode==="race" && body.provider==="gametop"){postStarted.resolve();await delayedPost.promise;}
        return route.fulfill({status:data.code==="cooldown"?409:200,json:data});
      }
      // Fragments such as #vote only reach the browser. Never contact the real directories.
      if(voteDirectory.some(s=>[s.url.split("#")[0],s.listing].includes(url.href))){
        visits.push(url.href);
        assert.equal(req.headers().authorization,undefined);
        if(mode==="stall"){await stalled.promise;return route.abort().catch(()=>{});}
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
    await wallet.locator('[data-item-id="61029"] img').waitFor();
    if(popups)await wallet.getByText('0',{exact:true}).waitFor();
    else {
      await wallet.locator('[role=status] button').waitFor();
      assert.equal(await enabled(),siteCount);
      mode="normal";
      await card("topg").click();
      await wallet.getByText('0',{exact:true}).waitFor();
      assert.equal(posts.length,0,"a balance retry must not record a vote");
    }
    const visible = page.locator("#votos [data-provider]:visible");
    const token = wallet.locator("button:has([data-item-id='61029'])");
    const tooltip = page.getByRole("tooltip");
    await token.hover();
    await tooltip.waitFor();
    assert.match(await tooltip.innerText(),/Blackout-WoW/);
    assert.doesNotMatch(await tooltip.innerText(),/#61029|Display 100480/);
    assert.equal(await token.getAttribute("aria-describedby"),await tooltip.getAttribute("id"));
    assert.equal(await tooltip.getAttribute("lang"),lang==="pt"?"pt-BR":lang);
    await page.keyboard.press("Escape");
    await tooltip.waitFor({state:"detached"});
    if(width===768){
      await page.setViewportSize({width:844,height:390});
      await token.click();
      await tooltip.waitFor();
      assert.ok(await token.evaluate(button=>{
        const {x,y,width,height}=button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(x+width/2,y+height/2));
      }),"landscape token card must leave the toggle reachable");
      await token.click();
      await tooltip.waitFor({state:"detached"});
      await page.setViewportSize({width,height:900});
    }
    assert.equal(posts.length,0,"inspecting the token must not cast a vote");
    const columns=width>=1270?4:width>=970?3:2;
    const search=page.locator('#votos input[type=text]');
    const checkGrid=async expected=>{
      assert.equal(await page.locator('#votos [aria-controls="vote-grid"], #votos [aria-current="page"]').count(),0);
      const positions=await visible.evaluateAll(nodes=>nodes.map(n=>{
        const {top,height}=n.getBoundingClientRect();
        return {key:n.dataset.provider,top:Math.round(top),fits:n.scrollWidth<=n.clientWidth+1&&height>=44};
      }));
      assert.deepEqual(positions.map(p=>p.key),expected);
      assert.ok(positions.every(p=>p.fits));
      assert.equal(new Set(positions.map(p=>p.top)).size,Math.ceil(expected.length/columns));
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    };
    const checkDirectory=async()=>{
      const cards=page.locator("#votos [data-provider]");
      const russian = {one:"сайт",few:"сайта",many:"сайтов"}[new Intl.PluralRules("ru").select(siteCount)];
      const siteLabel={es:"sitios para votar",en:"voting sites",pt:"sites para votar",ru:russian+" для голосования",it:"siti di voto",de:"Abstimmungsseiten"}[lang];
      assert.equal(await page.locator("#vote-sites-title").textContent(), `${await cards.count()} ${siteLabel}`);
      assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.provider)),voteDirectory.map(site=>site.key));
      assert.equal(await cards.evaluateAll(nodes=>new Set(nodes.map(n=>n.parentElement.parentElement)).size),1,
        "All voting sites belong to one grid, including those on cooldown");
      assert.equal(await page.locator("#slow-directories").count(),0);
      assert.equal(await page.locator("#votos [data-provider] ~ a").count(),0,"No secondary links on voting cards");
    };
    await checkDirectory();
    await checkGrid(voteDirectory.map(s=>s.key));
    for (const [key, hours] of Object.entries({toprealms:6,topserversgames:12,gamingtoplist:12,servertop100:12,mmtop200:12,
      topofmmos:12,epictop100:12,pvperz:12,dangertop100:12,vtop100:12,rulocus:12,warperia:24})) {
      assert.ok((await card(key).innerText()).includes(hours+" h"), key+" interval");
    }
    await visible.last().scrollIntoViewIfNeeded();
    assert.ok(await visible.last().evaluate(n=>n.getBoundingClientRect().bottom<=innerHeight+1));
    assert.equal(posts.length,0);
    await search.fill("MMORPG");
    assert.equal(await visible.count(),0);
    await search.fill("Mu Top 100");
    assert.equal(await visible.count(),1);
    assert.equal(await visible.getAttribute("data-provider"),"mutop100");
    await search.fill("");
    if(popups) {
      mode="storage";
      const reserved=context.waitForEvent("page");
      await card("topg").click();
      const unconfirmed=await reserved;
      await page.getByText(/No pudimos confirmar el Vote Token/).waitFor();
      assert.equal(unconfirmed.isClosed(),true);
      assert.equal(visits.length,0);
      assert.equal(await amount(),"0");
      assert.equal(await enabled(),siteCount);
      const attempt=posts.shift();
      mode="normal";
      for (const site of voteDirectory) {
        const slow=site.key==="privateserverindex";
        if(slow)mode="stall";
        const opened=context.waitForEvent("page",{timeout:15000});
        await card(site.key).click();
        const tab=await opened;
        tab.setDefaultTimeout(15500);
        await waitForCoin(site.key);
        if(slow) {
          await tab.getByText("La página tarda en responder").waitFor();
          assert.equal(await tab.getByRole("link",{name:"Reintentar"}).getAttribute("href"),site.url);
          mode="normal";
          stalled.resolve();
          await tab.getByRole("link",{name:"Reintentar"}).click();
        }
        await tab.getByText("Test directory").waitFor();
        assert.equal(tab.url(),site.url);
        assert.equal(await tab.evaluate(()=>window.opener),null);
        await tab.close();
        assert.equal(await card(site.key).locator("..").getByRole("link").count(),0);
      }
      assert.equal(posts.length,siteCount);
      assert.deepEqual(posts.find(p=>p.provider==="topg"),attempt,"retry with the same receipt");
      assert.equal((await ledger.balance("1")).history.length, Math.min(20,siteCount));
      await verifyVoteAccounting(store);
      assert.equal(await wallet.locator("time").count(),1);
      assert.ok(await wallet.getByText("Ya recibiste un token de cada sitio.").isVisible());
      if(process.env.VOTE_QA_OUTPUT)await wallet.screenshot({path:process.env.VOTE_QA_OUTPUT+"/wallet.png",animations:"disabled"});
      assert.equal(await amount(),String(siteCount));
      assert.equal(await enabled(),0);
      await checkDirectory();
      assert.equal(await page.locator("[data-provider] time").count(),voteDirectory.length);
      if(process.env.VOTE_QA_OUTPUT)await page.locator('#votos').screenshot({path:process.env.VOTE_QA_OUTPUT+"/"+width+".png",animations:"disabled"});
      mode="expires";
      await page.reload({waitUntil:"domcontentloaded"});
      await card("topg").locator('[id="vote-countdown-topg"]').getByText("Comprobando…").waitFor();
      assert.equal(await card("topg").isDisabled(),true,"client clock must not release a site");
      mode="normal";
      verifyExpiry.resolve();
      await card("topg").locator("time").waitFor();
      assert.equal(await enabled(),0);
      mode="stale";
      await page.reload({waitUntil:"domcontentloaded"});
      await card("topg").getByText("+1 Vote Token",{exact:true}).waitFor();
      mode="normal";
      const before=visits.length;
      await card("topg").click();
      await card("topg").locator("time").waitFor();
      await page.waitForTimeout(300);
      assert.equal(visits.length,before,"a server cooldown must not navigate to the voting site");
      assert.equal(context.pages().length,1,"the reserved blank tab closes on conflict");
      assert.equal(await amount(),String(siteCount));
      assert.deepEqual(errors,[]);
      console.log("PASS single scrolling grid,",siteCount,"destinations, slow connection, retry, clean cards, credits and timers");
      await context.close();
      continue;
    }
    mode="outage";
    await card("topg").click();
    await page.locator('[data-provider=topg] ~ [role=status]').waitFor();
    assert.equal(posts.length,2);
    assert.deepEqual(posts[0],posts[1]);
    assert.equal(await enabled(),siteCount,"one failed site must not block other sites");
    mode="storage";
    await card("topg").click();
    await page.locator('[data-provider=topg] ~ [role=status]').waitFor();
    assert.equal(await wallet.locator('a[target="_blank"]').count(),0);
    assert.equal(await enabled(),siteCount);
    assert.deepEqual(posts[0],posts[2]);
    // Queued votes apply to accounts whose historical balance is still pending.
    // Start with that account state, never replace a known balance with null.
    mode="noRecent";
    await page.reload({waitUntil:"domcontentloaded"});
    await wallet.getByText(queueCopy[lang].missing,{exact:true}).waitFor();
    mode="queue";
    await card("topg").click();
    await waitForCoin("topg");
    assert.equal(await amount(),"1");
    assert.ok(await wallet.getByText(queueCopy[lang].label,{exact:true}).isVisible());
    assert.equal(await enabled(),siteCount-1);
    await page.reload({waitUntil:"domcontentloaded"});
    await waitForCoin("topg");
    assert.equal(await amount(),"1");
    const queuedFilters = page.locator('#votos [role=group][aria-labelledby="vote-sites-title"] button');
    assert.deepEqual(await queuedFilters.locator('span').allTextContents(),[String(siteCount),String(siteCount-1),'1']);
    await queuedFilters.nth(2).click();
    await checkGrid(['topg']);
    await queuedFilters.nth(1).click();
    await checkGrid(voteDirectory.filter(s=>s.key!=='topg').map(s=>s.key));
    await queuedFilters.first().click();
    await search.fill('TopG');
    const matches=voteDirectory.filter(s=>s.name.toLowerCase().replace(/[^a-z0-9]/g,'').includes('topg')).length;
    assert.deepEqual(await queuedFilters.locator('span').allTextContents(),[String(matches),String(matches-1),'1']);
    await search.fill('');
    if(lang==="es" || lang==="en"){
      mode="noRecent";
      await page.reload({waitUntil:"domcontentloaded"});
      await wallet.getByText(queueCopy[lang].missing,{exact:true}).waitFor();
      assert.equal(await wallet.locator('[aria-live="polite"] strong').count(),0);
      assert.deepEqual(await queuedFilters.locator('span').allTextContents(),[String(siteCount),String(siteCount),'0']);
      mode="gift";
      await page.reload({waitUntil:"domcontentloaded"});
      await wallet.getByText("100",{exact:true}).waitFor();
      assert.deepEqual(await queuedFilters.locator('span').allTextContents(),[String(siteCount),String(siteCount),'0']);
      await page.goto(base+"/cuenta#vote-coins",{waitUntil:"domcontentloaded"});
      await page.locator("#vote-coins").getByText(/\+100 Vote Tokens/).waitFor();
      assert.equal(await page.locator("#vote-coins ol li").count(),0);
      mode="openingGift";
      await page.reload({waitUntil:"domcontentloaded"});
      const credited=page.locator("#vote-coins");
      await credited.getByText("330",{exact:true}).waitFor();
      assert.equal(await credited.getByText(/\+100 Vote Tokens/).count(),1);
      assert.equal(await credited.getByText(/230 Vote Tokens/).count(),1);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      mode="allQueued";
      await page.goto(base+"/votar",{waitUntil:"domcontentloaded"});
      await waitForCoin("topg");
      assert.deepEqual(await queuedFilters.locator('span').allTextContents(),[String(siteCount),"0",String(siteCount)]);
      assert.equal(await amount(),String(siteCount));
      await checkGrid(voteDirectory.map(s=>s.key));
      assert.equal(await wallet.locator("time").count(),1);
      await page.goto(base+"/cuenta#vote-coins",{waitUntil:"domcontentloaded"});
      const panel=page.locator("#vote-coins");
      await panel.locator("ol li").first().waitFor();
      assert.equal(await panel.locator("ol li").count(),20);
      assert.equal(await panel.locator("ol li").first().locator("strong").innerText(),voteDirectory.at(-1).name);
      assert.equal(await panel.locator("ol li").getByText(queueCopy[lang].label,{exact:true}).count(),20);
      assert.ok(!(await panel.innerText()).includes("+1"));
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    mode="slow";
    await page.goto(base+"/votar",{waitUntil:"domcontentloaded"});
    await card("gtop100").waitFor();
    assert.equal(await enabled(),0,"wait for the provider modes before recording a vote");
    firstRead.resolve();
    await wallet.getByText("0",{exact:true}).waitFor();
    assert.equal(await enabled(),siteCount);
    await card("gtop100").click();
    await waitForCoin("gtop100");
    const count=posts.length;
    const reopened=context.waitForEvent("page");
    await wallet.locator('a[href="'+voteDirectory.find(s=>s.key==="gtop100").url+'"]').click();
    const listing=await reopened;
    await listing.getByText("Test directory").waitFor();
    assert.equal(visits.length,1);
    assert.equal(count,posts.length,"popup recovery must not spend another click");
    await listing.close();
    assert.equal(await amount(),"1");
    assert.equal(await enabled(),siteCount-1);
    mode="normal";
    await page.reload({waitUntil:"domcontentloaded"});
    await waitForCoin("gtop100");
    assert.equal(await card("gtop100").isDisabled(),true);
    assert.equal(await card("gtop100").locator("..").getByRole("link").count(),0);
    mode="race";
    await card("gametop").click();
    await postStarted.promise;
    await card("topg").click();
    await waitForCoin("topg");
    delayedPost.resolve();
    await waitForCoin("gametop");
    assert.equal(await amount(),"3");
    assert.equal(await enabled(),siteCount-3);
    mode="normal";
    const second=await context.newPage();
    await second.goto(base+"/votar",{waitUntil:"domcontentloaded"});
    await second.locator("[data-provider=topg][data-cooldown=true]").waitFor();
    await second.locator('#votos input[type=text]').fill("x100top");
    await second.locator("[data-provider=x100top]").click();
    await second.locator("[data-provider=x100top][data-cooldown=true]").waitFor();
    await page.bringToFront();
    await page.locator('[data-provider=x100top][data-cooldown=true]').waitFor({state:"attached"});
    await checkDirectory();
    assert.equal(await amount(),"4");
    const filters = page.locator('#votos [role=group][aria-labelledby="vote-sites-title"] button');
    await filters.nth(1).click();
    await checkGrid(voteDirectory.map(s=>s.key).filter(key=>!["topg","gtop100","gametop","x100top"].includes(key)));
    await filters.nth(2).click();
    assert.equal(await visible.count(),4);
    await search.fill("gTop 100");
    assert.equal(await visible.count(),1);
    assert.equal(await visible.getAttribute("data-provider"),"gtop100");
    await search.fill("ZZZ");
    assert.equal(await visible.count(),0);
    await search.fill("");
    await filters.first().click();
    assert.equal(await visible.count(),siteCount);
    assert.equal(await page.locator("#votos [data-provider]").evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1)),true);
    assert.equal(await enabled(),siteCount-4);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    assert.equal((await ledger.balance("2")).balance,"0");
    await verifyVoteAccounting(store);
    assert.deepEqual(errors,[]);
    console.log("PASS",width,lang,"first vote, unavailable/slow balance, retry, independent sites, popup fallback, cooldown, concurrent saves, two tabs, ledger");
    if(process.env.VOTE_QA_OUTPUT)await page.locator('#votos').screenshot({path:process.env.VOTE_QA_OUTPUT+"/"+width+".png",animations:"disabled"});
    await context.close();
  }
} finally {await browser.close();}
