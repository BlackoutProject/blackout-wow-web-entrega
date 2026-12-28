// Run against an isolated build with PLAYWRIGHT_CORE set to the Playwright package directory.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {existsSync} from "node:fs";

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || "playwright-core");
const base=new URL(process.argv[2] || "http://127.0.0.1:4197").origin;
const edge="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined), headless:true});
try {
  for (const [width,lang] of [[1440,"es"],[820,"en"],[390,"pt"],[320,"es"]]) {
    const context=await browser.newContext({viewport:{width,height:950},serviceWorkers:"block"});
    await context.addCookies([{name:"lang",value:lang,url:base}]);
    await context.route("**/*",route=>{
      const url=new URL(route.request().url());
      return url.origin===base && !url.pathname.startsWith("/api/") && route.request().method()==="GET" ? route.continue() : route.abort();
    });
    await context.addInitScript(()=>Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{window.testCopy=text;}}}));
    const page=await context.newPage(),errors=[];
    page.setDefaultTimeout(10000);
    page.on("pageerror",err=>errors.push(err.message));
    const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),lang+" "+width);
    await page.goto(base+"/guia",{waitUntil:"load"});
    const q=s=>page.locator("main "+s);
    const tabs=q('[role=group]').first().locator("button");
    const find=q('input[type=search]');
    await find.waitFor();
    assert.equal(await q("h1").first().innerText().then(x=>x.toLowerCase()),{es:"guía del reino",pt:"guia do reino",en:"realm guide"}[lang]);
    assert.equal(await q("section button[aria-pressed]").count(),46);
    await fit();
    if(process.env.GUIDE_QA_OUTPUT)await page.screenshot({path:process.env.GUIDE_QA_OUTPUT+"/guide-"+width+".jpg",animations:"disabled",quality:86});
    await find.fill("#2000113");
    await q("section button[aria-pressed]").filter({hasText:"Omega Eclipse Prime"}).click();
    const card=q("section").filter({has:page.locator("select[aria-label]")});
    await card.locator("select").nth(0).selectOption("10");
    await card.locator("select[aria-label]").selectOption("en");
    await card.locator("button").first().click();
    assert.match(await page.evaluate(()=>window.testCopy),/Omega Eclipse Prime.*Evoker/);
    await find.fill("NoBossHere");
    assert.equal(await card.locator("button").first().isDisabled(),true);
    await tabs.nth(1).click();
    await q("input[type=range]").press("End");
    await q('section select:not([aria-label])').first().selectOption("10");
    await card.locator("button").first().click();
    assert.match(await page.evaluate(()=>window.testCopy),/T35.*V10/);
    await q('input[name=search]').fill("Ácid");
    assert.ok(await q('input[name=search]').evaluate(node=>node.checkValidity()));
    await fit();
    await tabs.nth(2).click();
    await q('button').filter({hasText:"5v5"}).click();
    await card.locator('input[type=checkbox]').check();
    await card.locator('input[type=datetime-local]').fill("2099-12-24T17:10");
    await card.locator("button").first().click();
    assert.match(await page.evaluate(()=>window.testCopy),/5v5.*<t:\d+:F>/);
    await fit();
    await page.reload({waitUntil:"load"});
    await q("button").filter({hasText:"3v3"}).waitFor();
    assert.equal(await tabs.count(),4);
    await tabs.nth(3).click();
    await q("code").first().waitFor();
    assert.equal(await q("code").count(),14);
    await find.fill("VBUFF");
    assert.equal(await q("code").innerText(),".vbuff");
    await q("section li button").click();
    assert.equal(await page.evaluate(()=>window.testCopy),".vbuff");
    await fit();
    await find.fill("");
    await page.reload({waitUntil:"load"});
    await q("code").first().waitFor();
    assert.equal(new URL(page.url()).hash,"#comandos");
    assert.deepEqual(errors,[]);
    console.log("PASS",width,lang,"commands, bosses, tiers, armory, arena, Discord copy, local date, hash and layout");
    await context.close();
  }
} finally {await browser.close();}
