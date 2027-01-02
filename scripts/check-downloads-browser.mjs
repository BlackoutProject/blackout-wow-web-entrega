// Usage: PLAYWRIGHT_CORE=... node scripts/check-downloads-browser.mjs [local origin]
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {existsSync} from "node:fs";

const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || "playwright-core");
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const base = new URL(process.argv[2] || "http://127.0.0.1:4248").origin;
const browser = await chromium.launch({executablePath:process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined), headless:true});

try {
  for (const [width, lang] of [[1366,"es"],[390,"es"],[1035,"es"],[320,"pt"],[768,"en"],[961,"pt"],[1440,"en"],[360,"ru"],[390,"de"],[1280,"it"],[375,"fr"]]) {
    const context = await browser.newContext({viewport:{width,height:width>=961?1480:900},serviceWorkers:"block",reducedMotion:"reduce"});
    await context.addCookies([{name:"lang",value:lang,url:base}]);
    await context.route("**/*",route=>{
      const url = new URL(route.request().url());
      if (url.origin !== base || url.pathname.startsWith("/api/") || route.request().resourceType()==="media") return route.abort();
      return route.continue();
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror",error=>errors.push(error.message));
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,"clipboard",{value:{writeText:async text=>{
        if (window.rejectCopy) throw Error("Copy denied");
        window.copiedLine=text;
      }}});
    });
    await page.goto(base+"/como-conectarme#descargas",{waitUntil:"load"});
    const guide=page.locator(".connection-guided-downloads");
    await guide.waitFor();
    await page.evaluate(()=>document.fonts.ready);
    const links=guide.locator(".connection-download-actions a:visible");
    const clients=guide.locator(".connection-clients");
    assert.equal(await clients.locator("input:checked").getAttribute("id"),lang==="es"?"client-es":"client-en");
    const checkLanguage=async code=>{
      await clients.locator('label[for="client-'+code+'"]').click();
      const group=clients.locator(".connection-sources:visible");
      assert.equal(await group.count(),1);
      assert.equal(await group.getAttribute("data-client"),code);
      assert.equal(await group.locator("a").count(),2);
      assert.ok(await group.locator(".connection-source-hint").isVisible());
      assert.doesNotMatch(await clients.innerText(),/enUS|esES/);
      const label=await clients.locator('label[for="client-'+code+'"]').innerText();
      for(const a of await group.locator("a").all()) assert.ok((await a.getAttribute("aria-label")).includes(label));
    };
    const measure=()=>links.evaluateAll(items=>items.map(a=>{
      const css=getComputedStyle(a);
      const box=a.getBoundingClientRect();
      return {style:[css.fontFamily,css.fontSize,css.fontWeight,css.color,css.opacity],label:a.innerText.trim(),
        fits:box.left>=0 && box.right<=innerWidth+1 && a.scrollWidth<=a.clientWidth+1 && box.height>=44 &&
          box.height<=(a.closest(".connection-clients") && getComputedStyle(a).flexDirection==="column" ? 96 : 56),
        top:box.top,bottom:box.bottom,left:box.left,right:box.right,width:box.width,height:box.height,
        url:a.href,target:a.target,iconCount:a.querySelectorAll("svg").length};
    }));
    await checkLanguage("en");
    const english=await measure();
    await checkLanguage("es");
    const spanish=await measure();
    assert.equal(english.length,8);
    assert.equal(spanish.length,8);
    assert.deepEqual(english.slice(2).map(b=>b.url),spanish.slice(2).map(b=>b.url));
    const styles=[...english.slice(0,2),...spanish];
    assert.equal(styles.length,10);
    assert.equal(new Set(styles.map(row=>row.url)).size,8);
    const uniqueStyles=new Set(styles.map(row=>JSON.stringify(row.style)));
    assert.equal(uniqueStyles.size,1,JSON.stringify(styles));
    assert.deepEqual(styles[0].style.slice(1),["14px","600","rgb(255, 247, 232)","1"]);
    assert.ok(styles.every(row=>row.fits && row.iconCount===2 && row.target==="_blank"),JSON.stringify(styles));
    const separators=await guide.locator(".connection-join:visible").allInnerTexts();
    assert.deepEqual(separators,[...Array(3).fill(({es:"o",pt:"ou",en:"or",it:"o",ru:"или",fr:"ou",de:"oder"})[lang]),"+"]);
    const [en,enDrive,es,esDrive]=styles;
    assert.ok(en.url.endsWith("/aBsjp0NA6") && enDrive.url.includes("/1bRomg2UUG6BSQ5ga0cN3tCmPw7z_w9h7/"));
    assert.ok(es.url.endsWith("/t02fgrgCn") && esDrive.url.includes("/1WU5H1W1Ig6nW4ME2oHAAvxOeZqvrFoTe/"));
    assert.deepEqual([en,enDrive,es,esDrive].map(b=>b.label),["Storage.to","Google Drive","Storage.to","Google Drive"]);
    for (const [first,second] of [[en,enDrive],[es,esDrive]]) {
      assert.ok(first.right<second.left || first.bottom<second.top, "Client links must not overlap");
      assert.ok(Math.abs(first.width-second.width)<1 && Math.abs(first.height-second.height)<1);
    }
    for (const id of ["nuevo","existente"]) {
      const article=guide.locator("#instalacion-"+id);
      assert.equal(await article.locator("ol > li").count(),3);
      const patchStep=article.locator("ol > li").nth(id==="nuevo"?1:0);
      for(const name of ["Google Drive","Storage.to"]) assert.equal(await patchStep.getByText(name,{exact:true}).count(),1);
      const tasks=patchStep.locator(".connection-tasks > li");
      assert.equal(await tasks.count(),3);
      assert.match(await tasks.nth(1).innerText(),/Data/);
      assert.match(await tasks.nth(2).innerText(),/WoW\.exe/);
      assert.ok(await patchStep.evaluate(el=>el.querySelector(".connection-tasks").getBoundingClientRect().top >
        el.querySelector(".connection-download-actions").getBoundingClientRect().bottom + 7));
      const gap=await patchStep.evaluate(el=>el.querySelector("a").getBoundingClientRect().top-el.querySelector("p").getBoundingClientRect().bottom);
      assert.ok(gap>=8 && gap<=22, "Gap above patch links: "+gap);
    }
    for (const [index,n] of [1,3,1,3,2,3,2].entries()) {
      const tasks=guide.locator("ul.connection-tasks").nth(index);
      assert.equal(await tasks.locator("li").count(),n);
      assert.ok(await tasks.evaluate(list=>[...list.children].every((item,i,all)=>
        (!i || item.getBoundingClientRect().top >= all[i-1].getBoundingClientRect().bottom+5) &&
        item.scrollWidth<=item.clientWidth+1)));
    }
    const output=process.env.GUIDE_QA_OUTPUT;
    if(output)await guide.screenshot({path:output+"/guide-"+width+".png",animations:"disabled",timeout:10000});
    const first=links.first();
    await first.hover();
    await page.keyboard.press("Tab");
    await first.focus();
    await first.evaluate(a=>Promise.all(a.getAnimations().map(anim=>anim.finished.catch(()=>{}))));
    assert.equal(await first.evaluate(a=>getComputedStyle(a).color),styles[0].style[3]);
    const cmd=guide.locator(".connection-realm-command");
    await cmd.locator("button").click();
    assert.equal(await page.evaluate(()=>window.copiedLine),"set realmlist logon.blackout-wow.com");
    await page.evaluate(()=>{window.rejectCopy=true;});
    await page.locator("#realmlist button").click();
    await page.locator('#realmlist [role="status"]').waitFor({state:"visible"});
    assert.ok((await page.locator('#realmlist [role="status"]').innerText()).length>25);
    await page.locator(".connection-filemap summary").click();
    await page.locator(".connection-filemap dl").waitFor();
    assert.equal(await page.locator(".connection-filemap dt").count(),4);
    if(output&&[390,1366].includes(width))await page.locator(".connection-filemap").screenshot({path:output+"/folders-"+width+".png",animations:"disabled"});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"page overflow "+width);
    assert.deepEqual(errors,[]);
    console.log("PASS",width,lang,"8 visible links, both client languages, two install paths, realmlist copy + fallback, folder guide");
    await context.close();
  }
} finally {
  await browser.close();
}
