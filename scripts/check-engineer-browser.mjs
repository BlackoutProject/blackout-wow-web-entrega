/** Dialogs live in the browser's top layer. A DOM pointer alone cannot cover them. */
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {existsSync} from "node:fs";

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || "playwright-core");
const base=new URL(process.argv[2] || "http://127.0.0.1:4196").origin;
const edge="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const executablePath=process.env.BROWSER_PATH || (existsSync(edge)?edge:undefined);
const browser=await chromium.launch({executablePath,headless:true});

async function audit(touch){
  const page=await browser.newPage({viewport:touch?{width:390,height:844}:{width:1366,height:768},
    serviceWorkers:"block",locale:"es",hasTouch:touch,isMobile:touch,deviceScaleFactor:touch?2:1.25});
  await page.context().addCookies([{name:"lang",value:"es",url:base}]);
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.setDefaultTimeout(12000);
  await page.route("**/*",route=>{
    const req=route.request(), url=new URL(req.url());
    if(req.method()!=="GET"||url.origin!==base||req.headers().authorization)return route.abort();
    if(url.pathname==="/api/realm-status")return route.fulfill({json:{realmStatus:"ONLINE"}});
    if(url.pathname.startsWith("/api/"))return route.abort();
    return route.continue();
  });
  await page.goto(base,{waitUntil:"domcontentloaded",timeout:35000});
  const help=page.locator('button[aria-label$="· Blackout WoW"]');
  const dialog=page.locator('dialog[open][aria-labelledby="engineer-name"]');
  const painted=page.locator(".blackout-cursor");
  const native=async (node,expected="pointer")=>{
    if(touch)return;
    const cursor=await node.evaluate(el=>getComputedStyle(el).cursor);
    assert.equal(cursor,expected,"Native pointer over "+await node.evaluate(e=>e.tagName));
    assert.equal(await painted.getAttribute("data-visible"),"false");
    assert.equal(await page.locator("html").getAttribute("data-blackout-cursor"),null);
  };
  const button=label=>dialog.getByRole("button",{name:label,exact:true});
  const press=async (node,edge=false)=>{
    await node.waitFor();
    const box=await node.boundingBox();
    assert.ok(box);
    const x=box.x+(edge?1.5:box.width/2);
    const y=box.y+box.height/2;
    const hit=()=>node.evaluate((el,[x,y])=>el.contains(document.elementFromPoint(x,y)),[x,y]);
    assert.ok(await hit(),"Control covered at "+x+","+y);
    if(touch){await page.touchscreen.tap(x,y);return}
    await page.mouse.move(x,y);
    await native(node);
    await page.mouse.down();
    await page.waitForTimeout(160);
    assert.ok(await hit(),"Control moved away during press");
    assert.deepEqual(await node.boundingBox(),box,"Click target must remain stationary");
    await native(node);
    await page.mouse.up();
  };
  await help.waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(350);
  if(touch){
    // Touch the very bottom of the visible Help label, not the avatar.
    const box=await help.locator("span").last().boundingBox();
    await page.touchscreen.tap(box.x+box.width/2,box.y+box.height-2);
  } else {
    await page.mouse.move(350,180);
    await page.waitForFunction(()=>document.querySelector('.blackout-cursor')?.dataset.visible==="true");
    await press(help);
  }
  await dialog.waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await native(dialog.locator("header h2"),"default");
  await native(dialog.locator("select"));
  const topics=["Buscar personaje","Clasificaciones","Cómo jugar","Donaciones","Cómo votar","Mi cuenta","El reino","Reglas"];
  const latest=dialog.locator('[data-latest=true]');
  const checkMenu=async()=>{
    await button(topics[0]).waitFor();
    const allVisible=await dialog.evaluate(el=>{
      const footer=el.querySelector("footer").getBoundingClientRect();
      const header=el.querySelector("header").getBoundingClientRect();
      const menu=[...el.querySelectorAll("button")].filter(b=>!b.closest("header,footer")&&b.getClientRects().length);
      return menu.length===8 && menu.every(b=>{
        const rect=b.getBoundingClientRect();
        return rect.bottom<=footer.top&&rect.top>=header.bottom;
      });
    });
    assert.ok(allVisible,"Menu must fit between the header and the composer");
  };
  for (const [i,label] of topics.entries()){
    await checkMenu();
    await press(button(label),i%2===0);
    await latest.waitFor();
    await page.waitForFunction(label=>document.querySelector("[data-latest=true] p")?.textContent===label,label);
    assert.ok((await latest.innerText()).length>label.length);
    await press(button("Temas"));
    if(i===2){
      await press(button("Volver al chat"));
      await latest.waitFor();
      assert.equal(await latest.locator("p").first().innerText(),label);
      await press(button("Temas"));
    }
  }
  await checkMenu();
  await press(button("Nueva conversación"));
  await press(button("Cómo jugar"));
  await latest.waitFor();
  const followup=button("Ya tengo 3.3.5a");
  await followup.scrollIntoViewIfNeeded();
  await press(followup);
  await latest.locator("code").waitFor();
  const field=dialog.locator("input");
  if(!touch)await field.hover();
  await native(field,"text");
  await field.fill("realmlist");
  await press(dialog.locator("form button"));
  await page.waitForFunction(()=>document.querySelector("[data-latest=true] p")?.textContent==="realmlist");
  await latest.locator("code").waitFor();
  await press(button("Cerrar"));
  await dialog.waitFor({state:"hidden"});
  if(!touch){
    await help.hover();
    await native(help);
    await page.mouse.move(350,180);
    await page.waitForFunction(()=>document.querySelector(".blackout-cursor")?.dataset.visible==="true");
  }
  assert.deepEqual(errors,[]);
  console.log("PASS",touch?"touch":"mouse","8 choices, menu, back, follow-up, submit, close and pointer handoff");
  await page.close();
}
try{await Promise.all([audit(false),audit(true)])}finally{await browser.close()}
