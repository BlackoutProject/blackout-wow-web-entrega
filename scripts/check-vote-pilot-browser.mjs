// Isolated browser smoke test. Run after building the web app, with PLAYWRIGHT_CORE set.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {randomBytes} from "node:crypto";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {createServer} from "node:net";
import {webLedger} from "../src/lib/voting/web-ledger.ts";
import {voteDirectory} from "../src/lib/voting/directory.ts";
import {pilotLink,withRewards} from "../src/lib/voting/confirmed.ts";

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const hostname='127.0.0.1';
const tmp=createServer().listen(0,hostname);
await once(tmp,'listening');
const {port}=tmp.address();
tmp.close();
await once(tmp,'close');
const base='http://'+hostname+':'+port;
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H',hostname,'-p',String(port)],
  {windowsHide:true,stdio:['ignore','pipe','inherit'],env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",VERCEL_ENV:"development"}});
const pilotSites=['gtop100','rulocus','gametoor','mmtop200','elitetop100x'];
process.env.BLACKOUT_VOTE_INTENT_KEY=randomBytes(32).toString('hex');
process.env.BLACKOUT_VOTE_KEYS=JSON.stringify(Object.fromEntries(pilotSites.map(k=>[k,randomBytes(24).toString('hex')])));
process.env.BLACKOUT_VOTE_PILOT_ACCOUNT='11';
process.env.BLACKOUT_VOTE_LIVE='';
let browser;
try {
  await new Promise((resolve,reject)=>{
    const limit=setTimeout(()=>reject(Error("Local Next.js timeout")),30000);
    server.stdout.on('data',data=>{if(/Ready in/i.test(data.toString())){clearTimeout(limit);resolve()}});
    server.once('exit',()=>{clearTimeout(limit);reject(Error('Next.js exited'))});
  });
  browser=await chromium.launch({executablePath:process.env.BROWSER_PATH,headless:true});
  for (const [width,account,popups] of [[1280,'11',true],[390,'11',false],[360,'12',true]]) {
    const files=new Map(),errors=[],posts=[],targets=[];
    const ledger=webLedger({
      async read(k){return structuredClone(files.get(k)??{ledger:{version:1,accounts:{}},etag:'0'})},
      async replace(k,ledger,etag){
        if((files.get(k)?.etag??'0')!==etag)return false;
        files.set(k,{ledger,etag:String(Number(etag)+1)});
        return true;
      }
    });
    const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
    await context.addCookies([{name:'lang',value:'es',url:base}]);
    await context.addInitScript(allow=>{
      if(location.pathname==='/votar'){
        localStorage.setItem('blackout_wow_auth',JSON.stringify({accessToken:'isolated',refreshToken:null,portalRole:'PLAYER'}));
        if(!allow)window.open=()=>null;
      }
    },popups);
    await context.route('**/*',async route=>{
      const req=route.request(), url=new URL(req.url());
      if(url.pathname==='/api/v1/me/game-account')
        return route.fulfill({json:{username:'test',accountId:Number(account),portalRole:'PLAYER'}});
      if(url.origin===base && url.pathname==='/api/vote-coins'){
        assert.equal(req.headers().authorization,'Bearer isolated');
        if(req.method()==='GET') return route.fulfill({json:withRewards(await ledger.balance(account),account)});
        const body=req.postDataJSON();
        const site=voteDirectory.find(s=>s.key===body.provider);
        posts.push(site.key);
        const summary=await ledger.credit(account,body);
        const pilot=await pilotLink(ledger,account,site);
        const target=pilot?.url??site.url;
        assert.equal(!!pilot,account==='11');
        targets.push(target);
        return route.fulfill({json:{...withRewards(summary,account),pilot}});
      }
      if(url.origin!==base || url.pathname.startsWith('/api/') || req.method()!=='GET'|| req.headers().authorization){
        if(targets.includes(url.href) && !req.headers().authorization)
          return route.fulfill({contentType:'text/html',body:'Mock listing'});
        return route.abort();
      }
      return route.continue();
    });
    const page=await context.newPage();
    page.setDefaultTimeout(11000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'/votar',{waitUntil:'domcontentloaded'});
    await page.locator('#vote-grid button[data-provider="gtop100"]:enabled').waitFor();
    assert.equal(await page.locator('#vote-grid button[data-provider]:enabled').count(),voteDirectory.length);
    const filters=page.locator('#votos [aria-labelledby="vote-sites-title"] button');
    for(const key of pilotSites){
      const popup=popups?context.waitForEvent('page',{timeout:14000}):null;
      await page.locator('#vote-grid button[data-provider="'+key+'"]').click();
      await page.locator('#vote-grid button[data-provider="'+key+'"][data-cooldown=true]:disabled').waitFor();
      if(popup){
        const tab=await popup;
        await tab.getByText('Mock listing').waitFor({timeout:8000});
        assert.equal(tab.url(),targets.at(-1));
        await tab.close();
      }else{
        await page.locator('#votos a[href="'+targets.at(-1)+'"]').waitFor();
      }
      assert.equal(await page.locator('#votos header [aria-live="polite"] strong').innerText(),String(posts.length));
    }
    await page.mouse.move(1,1);
    const cards=page.locator('#vote-grid [data-provider]');
    assert.equal(await page.locator('#votos [data-provider="voterank"], #votos a[href*="voterank.net"]').count(),0);
    const palettes=await cards.evaluateAll(nodes=>new Set(nodes.map(button=>{
      const style=getComputedStyle(button);
      return [style.backgroundImage,style.backgroundColor,style.borderColor,
        getComputedStyle(button.querySelector("small")).color,
        getComputedStyle(button.querySelector("span")).color].join("|");
    })).size);
    assert.equal(palettes,1,'All directories use the same palette, including verified votes and cooldowns');
    await filters.nth(1).click();
    assert.equal(await page.locator('#vote-grid button[data-provider]:visible').count(),voteDirectory.length-pilotSites.length);
    await filters.nth(2).click();
    assert.equal(await page.locator('#vote-grid button[data-provider]:visible').count(),5);
    assert.deepEqual(posts,pilotSites);
    assert.deepEqual(errors,[]);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    console.log(width,'px, pilot',account==='11','popup',popups,': OK');
    await context.close();
  }
} finally {
  if(browser) await browser.close();
  server.kill();
}
