// Run against an isolated build with PLAYWRIGHT_CORE set to the Playwright package directory.
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {existsSync} from "node:fs";

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || "playwright-core");
const base=new URL(process.argv[2] || "http://127.0.0.1:4197").origin;
const commands=[".maxskill",".mall",".chat",".rai",".buff",".vbuff",".bank",".rep",".combat"];
const descriptions={
  es:["Maximizar habilidades","Teletransporte al Mall","Chat global","Reiniciar raids","Buffs del servidor","Buffs exclusivos VIP","Abrir banco","Reparar equipamiento","Salir de combate"],
  fr:["Maximiser les compétences","Se téléporter au Mall","Chat mondial","Réinitialiser les raids","Améliorations du serveur","Améliorations VIP","Ouvrir la banque","Réparer l’équipement","Quitter le combat"],
  en:["Maximize skills","Teleport to Mall","Global chat","Reset raids","Server buffs","VIP buffs","Open bank","Repair gear","Leave combat"],
};
const edge="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined), headless:true});
try {
  for (const [width,lang] of [[1440,"es"],[820,"en"],[390,"pt"],[360,"ru"],[768,"it"],[375,"de"],[360,"fr"],[320,"es"]]) {
    const context=await browser.newContext({viewport:{width,height:950},serviceWorkers:"block"});
    await context.addCookies([{name:"lang",value:lang,url:base}]);
    await context.route("**/*",route=>{
      const url=new URL(route.request().url());
      return url.origin===base && !url.pathname.startsWith("/api/") && route.request().method()==="GET" ? route.continue() : route.abort();
    });
    await context.addInitScript(()=>Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{if(window.rejectCopy)throw Error("Copy denied");window.testCopy=text;}}}));
    const page=await context.newPage(),errors=[];
    page.setDefaultTimeout(10000);
    page.on("pageerror",err=>errors.push(err.message));
    const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),lang+" "+width);
    const title={es:"Comandos",en:"Commands",pt:"Comandos",ru:"Команды",it:"Comandi",de:"Befehle",fr:"Commandes"}[lang];
    const path=width===320?"/servidor":"/";
    await page.goto(base+path,{waitUntil:"load"});
    const link=page.locator('main a[href="/guia"]');
    assert.equal(await link.count(),1);
    assert.ok((await link.textContent()).includes(title));
    await link.click();
    await page.waitForURL(base+"/guia");
    const q=s=>page.locator("main "+s);
    const filters=q('[role=group] button');
    const find=q('input[type=search]');
    await find.waitFor();
    if(lang==="fr"){
      assert.ok(await find.evaluate(field=>{
        const style=getComputedStyle(field),ctx=document.createElement("canvas").getContext("2d");
        ctx.font=style.font;
        return ctx.measureText(field.placeholder).width<=field.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
      }),"Clipped search placeholder");
    }
    assert.equal(await q("h1").textContent(),title);
    assert.equal(await q('[role=group]').count(),1);
    assert.equal(await q('aside,select,input[type=range],input[type=datetime-local]').count(),0);
    assert.equal(await filters.count(),3);
    assert.deepEqual(await q("code").allTextContents(),commands);
    if(descriptions[lang]){
      assert.deepEqual(await q("section li p").allTextContents(),descriptions[lang]);
      await find.fill(lang==="fr"?"mondial":"global");
      assert.equal(await q("code").innerText(),".chat");
      await find.fill("");
    }
    await fit();
    if(process.env.GUIDE_QA_OUTPUT)await page.screenshot({path:process.env.GUIDE_QA_OUTPUT+"/guide-"+width+".jpg",animations:"disabled",quality:86});
    await filters.nth(1).click();
    assert.deepEqual(await q("code").allTextContents(),commands.filter(c=>c!==".vbuff"));
    await filters.nth(2).click();
    assert.deepEqual(await q("code").allTextContents(),[".vbuff"]);
    await find.fill("VBUFF");
    assert.equal(await q("code").innerText(),".vbuff");
    await q("section li button").click();
    await page.waitForFunction(()=>window.testCopy===".vbuff");
    await fit();
    await find.fill("no-result");
    assert.equal(await q("code").count(),0);
    await q('section [role="status"]').waitFor();
    await find.fill("");
    await filters.first().click();
    await page.evaluate(()=>{window.rejectCopy=true;});
    await q("section li button").first().click();
    const fallback=q('section input[readonly]');
    await fallback.waitFor();
    assert.equal(await fallback.inputValue(),".maxskill");
    await fit();
    await page.goto(base+"/guia#comandos");
    await page.reload({waitUntil:"load"});
    await q("code").first().waitFor();
    assert.deepEqual(await q("code").allTextContents(),commands);
    assert.equal(await q("h1").textContent(),title);
    assert.deepEqual(errors,[]);
    console.log("PASS",width,lang,"direct commands link, filters, search, copy, fallback, old URL and layout");
    await context.close();
  }
} finally {await browser.close();}
