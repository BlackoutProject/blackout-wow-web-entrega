/** Dialogs live in the browser's top layer. A DOM pointer alone cannot cover them. */
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {existsSync} from "node:fs";

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || "playwright-core");
const base=new URL(process.argv[2] || "http://127.0.0.1:4196").origin;
const edge="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const executablePath=process.env.BROWSER_PATH || (existsSync(edge)?edge:undefined);
const browser=await chromium.launch({executablePath,headless:true});

try {
  const page=await browser.newPage({viewport:{width:1366,height:800},serviceWorkers:"block"});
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
  const checkArrow=async node=>{
    const cursor=await node.evaluate(el=>getComputedStyle(el).cursor);
    assert.match(cursor,/^url\("data:image\/png;base64,/,"Blackout pointer missing over "+await node.evaluate(e=>e.tagName));
    assert.match(cursor,/5 4, default$/);
    assert.equal(await painted.evaluate(el=>getComputedStyle(el).visibility),"hidden");
  };
  await help.hover();
  await page.waitForFunction(()=>document.querySelector('.blackout-cursor')?.dataset.visible==="true");
  await help.click();
  await dialog.waitFor();
  await page.evaluate(()=>document.fonts.ready);
  const allTopicsVisible=await dialog.evaluate(el=>{
    const footer=el.querySelector("footer").getBoundingClientRect();
    return [...el.querySelectorAll("button")].filter(button=>!button.closest("footer"))
      .every(button=>button.getBoundingClientRect().bottom<=footer.top);
  });
  assert.ok(allTopicsVisible,"Composer covers the initial menu");
  await dialog.locator("header h2").hover();
  await checkArrow(dialog.locator("header h2"));
  assert.match(await dialog.evaluate(el=>getComputedStyle(el,"::backdrop").cursor),/^(url\(|auto)/);
  await checkArrow(dialog.locator("select"));
  const button=dialog.locator("button:enabled").filter({has:page.locator("svg")}).last();
  await button.hover();
  await page.mouse.down();
  await checkArrow(button);
  await checkArrow(button.locator("svg").first());
  await page.mouse.up();
  await dialog.locator("[data-latest=true]").waitFor();
  const field=dialog.locator("input");
  await field.hover();
  assert.equal(await field.evaluate(node=>getComputedStyle(node).cursor),"text");
  await field.fill("realmlist");
  const send=dialog.locator("form button");
  await send.hover();
  await checkArrow(send);
  await send.click();
  await dialog.locator("[data-latest=true] code").waitFor();
  const close=dialog.locator("header button").last();
  await close.hover();
  await checkArrow(close);
  await close.click();
  await dialog.waitFor({state:"hidden"});
  await help.hover();
  await page.waitForFunction(()=>{
    const el=document.querySelector(".blackout-cursor");
    return el.dataset.visible==="true"&&getComputedStyle(el).visibility==="visible";
  });
  console.log("PASS Blackout pointer on launcher, modal controls, press, input, submit and close");
}finally{await browser.close()}
