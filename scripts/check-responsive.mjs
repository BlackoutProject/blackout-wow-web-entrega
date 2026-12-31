// Run with node --import tsx scripts/check-responsive.mjs http://127.0.0.1:3000
// Public pages use the deployed assets. Account data stays in this isolated test.
import {createRequire} from "node:module";
import {existsSync} from "node:fs";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {voteDirectory} from "../src/lib/voting/directory.ts";

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || "playwright-core");
const edge="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const base=new URL(process.argv[2] || "http://127.0.0.1:3000").origin;
const out=process.env.QA_OUTPUT || ".qa/responsive";
const routes={
  inicio:"/", entrar:"/login", registro:"/registro", recuperar:"/recuperar", restablecer:"/restablecer",
  servidor:"/servidor", guia:"/guia", conectar:"/como-conectarme", reglas:"/terminos-y-condiciones",
  armeria:"/armeria?search=Druidmasters", personaje:"/armeria/personaje/new/10",
  rankings:"/armeria/clasificaciones", cuenta:"/cuenta", votar:"/votar", showroom:"/cuenta/showroom",
};
const fixtures={
  "/api/v1/me/game-account":{username:"VistaPrevia",email:"test@example.invalid",accountId:7,online:false,portalRole:"PLAYER",characterCount:1},
  "/api/v1/me/characters":[{guid:10,id:10,name:"Druidmasters",class:11,classId:11,race:4,level:255,source:"new"}],
  "/api/donor/characters":[{id:10,name:"Druidmasters",level:255}],
  "/api/account/status":{checkedAt:Math.floor(Date.now()/1000),highestLevel:255,vipLevel:2,gmLevel:0,ban:null,mute:null,playedSeconds:912300},
  "/api/vote-coins":{balance:"5",history:[],serverNow:new Date().toISOString(),providers:voteDirectory.map(({key})=>({key,nextVoteAt:null,verification:key==="vtop100"?"check":"click"}))},
  "/api/donor/catalog":JSON.parse(await readFile("src/data/donor-catalog.json","utf8"))
};
const widths=[[390,844],[320,568],[360,780],[430,932],[600,900],[768,1024],[844,390],[1024,768],[1181,860],[1201,830],[1366,768],[1440,900]];
const report={checks:[],errors:[],failures:[],flows:[]};
function inspect(){
  const rect=e=>e.getBoundingClientRect();
  const shown=e=>e && e.checkVisibility({visibilityProperty:true}) && rect(e).width>0 && rect(e).height>0 &&
    !(rect(e).width<=1 && rect(e).height<=1 && getComputedStyle(e).clipPath!=="none");
  const label=e=>(e.getAttribute("aria-label")||e.textContent||e.className||e.tagName).trim().slice(0,39);
  const items=[...document.querySelectorAll("h1,h2,h3,p,a,button,input,select,summary,label,th,td")].filter(e=>shown(e)&&!e.closest('[aria-hidden=true]')&&!String(e.className).includes("skip"));
  const striped=items.find(e=>e.matches("button,a.site-account,a.wc-button,a.lore-button") && getComputedStyle(e).backgroundImage.includes("repeating-linear-gradient("));
  if(striped)throw Error("Striped control background: "+label(striped));
  const outside=items.filter(e=>rect(e).left < -2 || rect(e).right>innerWidth+2).map(label);
  // Measure the copy itself. Animated button highlights can extend past the edge.
  const range=document.createRange();
  const clipped=items.filter(e=>{
    if(!e.clientWidth||e.scrollWidth<=e.clientWidth+3||e.closest(".sr-only")||
      ["auto","scroll"].includes(getComputedStyle(e).overflowX))return false;
    for(let parent=e.parentElement;parent;parent=parent.parentElement){
      if(rect(parent).width<=1&&rect(parent).height<=1&&getComputedStyle(parent).clipPath!=="none")return false;
    }
    const box=rect(e);
    const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      if(!node.data.trim())continue;
      range.selectNodeContents(node);
      if([...range.getClientRects()].some(r=>r.left<box.left-3||r.right>box.right+3))return true;
    }
    return false;
  }).map(label);
  const small=items.filter(e=>e.matches('button,summary,input:not([type=checkbox])')&&rect(e).height<38).map(label);
  const splitWords=new Set();
  for(const item of items.filter(e=>e.matches("a,button,summary,h1,h2,h3,label,th"))){
    const walker=document.createTreeWalker(item,NodeFilter.SHOW_TEXT);
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      for(const match of node.data.matchAll(/\p{L}{4,}/gu)){
        range.setStart(node,match.index);
        range.setEnd(node,match.index+match[0].length);
        const parts=[...range.getClientRects()];
        if(parts.length>1&&parts.at(-1).top>=parts[0].bottom-2)splitWords.add(match[0]);
      }
    }
  }
  const fields=items.filter(e=>e.matches('input:not([type=checkbox]),select')&&parseFloat(getComputedStyle(e).fontSize)<16).map(label);
  const head=[...document.querySelectorAll(".site-header-inner :is(button,a)")].filter(shown);
  const overlap=head.filter((el,i)=>head.slice(i+1).some(other=>{
    const a=rect(el),b=rect(other);return Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
  })).map(label);
  return {overflow:document.documentElement.scrollWidth>innerWidth+1,overlap,outside,clipped,small,fields,splitWords:[...splitWords],
    header:rect(document.querySelector(".site-header")).height,
    broken:[...document.images].filter(e=>shown(e)&&e.complete&&!e.naturalWidth).map(e=>e.src.slice(0,90)),
    unnamed:items.filter(e=>e.matches("button")&&!e.textContent.trim()&&!e.getAttribute("aria-label")&&!e.title).length,
    title:document.querySelector("h1")?.textContent?.trim().slice(0,50)};
}

await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH || (existsSync(edge)?edge:undefined),headless:true});
const save=()=>writeFile(out+"/report.json",JSON.stringify(report,null,2));
try {
  for(const lang of (process.env.QA_LANGS||"es").split(",")){
    const queue=Object.keys(routes).filter(k=>!process.env.QA_PAGES||process.env.QA_PAGES.split(",").includes(k));
    async function worker(){
      const ctx=await browser.newContext({locale:lang,hasTouch:true,viewport:{width:390,height:844},serviceWorkers:"block"});
      await ctx.addCookies([{name:"lang",value:lang,url:base}]);
      await ctx.addInitScript(origin=>{
        if(window!==window.top||location.origin!==origin)return;
        if(["/cuenta","/cuenta/showroom","/votar"].includes(location.pathname))
          localStorage.setItem("blackout_wow_auth",JSON.stringify({accessToken:"fixture",portalRole:"PLAYER",refreshToken:null}));
        else localStorage.removeItem("blackout_wow_auth");
      },base);
      await ctx.route("**/*",route=>{
        const r=route.request(),u=new URL(r.url());
        if(r.method()!=="GET")return route.abort();
        if(Object.hasOwn(fixtures,u.pathname))return route.fulfill({json:fixtures[u.pathname]});
        if(u.origin!==base||r.headers().authorization||u.pathname.startsWith("/api/v1/"))return route.abort();
        return route.continue();
      });
      const page=await ctx.newPage();
      page.setDefaultTimeout(15500);
      let name;
      page.on("pageerror",err=>report.errors.push({name,lang,error:err.message.slice(0,145)}));
      page.on("response",r=>{if(r.status()>=400 && r.url().startsWith(base))report.failures.push({name,lang,path:new URL(r.url()).pathname,status:r.status()});});
      while((name=queue.shift())){
        try {
          await page.setViewportSize({width:390,height:844});
          const res=await page.goto(base+routes[name],{waitUntil:"domcontentloaded",timeout:35000});
          if(!res.ok())throw Error("HTTP "+res.status());
          await page.locator("h1").first().waitFor();
          const selector={armeria:'a[href*="/armeria/personaje/"]',personaje:'main [class*=controls] button',cuenta:"#my-account-state",votar:"#vote-directory-title",showroom:'main select option[value="10"]',rankings:'main time[aria-live], main [aria-live] time[datetime]'}[name];
          if(selector)await page.locator(selector).first().waitFor({state:"attached"});
          if(name==="showroom")await page.locator('main [class*=controls] button').first().waitFor({state:"attached"});
          if(name==="votar"){
            const buttons=page.locator("#vote-grid button[data-provider]:enabled");
            await buttons.first().waitFor();
            if(await buttons.count()!==voteDirectory.length)throw Error("Missing vote buttons");
          }
          await page.evaluate(()=>document.fonts.ready);
          await page.locator('#site-main[data-effects-paused]').waitFor({state:'attached'});
          for(const [width,height] of widths){
            await page.setViewportSize({width,height});
            await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))));
            const data=await page.evaluate(inspect);
            report.checks.push({lang,name,width,height,...data});
            if(width<=1024&&data.fields.length)throw Error("Text inputs below 16px at "+width);
            if(width<=700&&data.header>70)throw Error("Oversized mobile header");
            if(name==="recuperar" && width<=700 && height>=568){
              const submit=await page.locator("form:has(#recover-email) button[type=submit]:visible").boundingBox();
              if(!submit || submit.y+submit.height>height)throw Error("Recovery action below first screen at "+width);
            }
            if(name==="inicio"){
              const clear=await page.locator(".blackout-hero").evaluate(hero=>{
                const crest=hero.querySelector('img[alt="Blackout WoW"]')?.getBoundingClientRect();
                const scene=hero.querySelector(".wc-ambient")?.getBoundingClientRect();
                // The first quarter fades to dark. Keep the crest out of the lit portrait.
                return crest?.width>0 && scene?.width>0 && crest.right<=scene.left+scene.width*.27;
              });
              if(!clear)throw Error("Crest over the orc portrait at "+width);
            }
            if(lang==="es" && [320,390,1366].includes(width)){
              await page.screenshot({path:out+"/"+name+"-"+width+".png",animations:"disabled"});
            }
            if(["inicio","cuenta"].includes(name) && [320,390,844].includes(width)){
              const button=page.locator(".site-menu-button"), menu=page.locator("#site-mobile-menu");
              await button.click();
              await menu.waitFor();
              const bounds=await menu.boundingBox();
              if(bounds.y+bounds.height>height+1||await menu.evaluate(e=>e.scrollWidth>e.clientWidth+1))throw Error("Menu clipped at "+width);
              if(width<700){
                if(lang==="es"&&width===390)await page.screenshot({path:out+"/"+name+"-menu.png",animations:"disabled"});
                const trigger=menu.locator(".language-trigger");
                await trigger.click();
                await menu.getByRole("menuitemradio").last().waitFor();
                await page.keyboard.press("Escape");
                if(!(await menu.isVisible())||await trigger.getAttribute("aria-expanded")!=="false")throw Error("Nested Escape");
              }
              await menu.locator("a").last().scrollIntoViewIfNeeded();
              await page.keyboard.press("Escape");
              await menu.waitFor({state:"hidden"});
              if(width===390 && name==="inicio"){
                const url=page.url();
                await button.tap();
                await menu.waitFor();
                const cta=await page.locator('.blackout-hero a[href="/registro"]').boundingBox();
                await page.touchscreen.tap(cta.x+cta.width/2,cta.y+cta.height/2);
                await menu.waitFor({state:"hidden"});
                if(page.url()!==url || !await button.evaluate(el=>document.activeElement===el))
                  throw Error("Tap reached the page behind the open menu");
              }
              report.flows.push([lang,name,width,"menu"]);
            }
          }
          if(name==="inicio"){
            const hero=page.locator(".blackout-hero");
            const film=hero.locator("video");
            if(await hero.locator("button").count() || await page.locator(".wc-ambient video[controls]").count())
              throw Error("Playback controls on ambient video");
            if(!await film.evaluate(v=>v.muted && v.loop && (v.playsInline ?? v.hasAttribute("playsinline"))))throw Error("Unexpected background playback mode");
            await page.emulateMedia({reducedMotion:"reduce"});
            await page.waitForFunction(()=>[...document.querySelectorAll(".wc-ambient video")].every(v=>!v.hasAttribute("src") && v.paused));
            await page.emulateMedia({reducedMotion:"no-preference"});
            await hero.scrollIntoViewIfNeeded();
            await page.waitForFunction(()=>{const v=document.querySelector(".blackout-hero video");return !v.paused && v.currentTime>0 && v.style.opacity==="1"});
            report.flows.push([lang,name,1440,"ambient motion"]);
            const frame=page.locator(".wc-trailer-frame");
            if(await frame.locator("iframe,button").count())throw Error("Unexpected player or controls on the cover");
            const trailer=page.locator("#trailer");
            for(const width of [320,390,768,1366]){
              await page.setViewportSize({width,height:844});
              await trailer.scrollIntoViewIfNeeded();
              await frame.locator("img").evaluate(img=>img.decode());
              await trailer.screenshot({path:out+"/trailer-"+lang+"-"+width+".png",animations:"disabled"});
            }
            await page.setViewportSize({width:390,height:844});
            await page.locator("#reino").scrollIntoViewIfNeeded();
            await page.waitForFunction(()=>document.querySelector(".blackout-hero video").paused);
            await trailer.scrollIntoViewIfNeeded();
            // Tap the artwork itself. Third-party requests stay blocked.
            await frame.tap({position:{x:44,y:40}});
            await page.waitForFunction(()=>document.activeElement?.matches(".wc-trailer-close"));
            if(!await frame.locator("iframe").count())throw Error("Trailer did not open on touch");
            await page.keyboard.press("Escape");
            await page.waitForFunction(()=>document.activeElement?.matches(".wc-trailer-cover"));
            await page.keyboard.press("Enter");
            await page.waitForFunction(()=>document.activeElement?.matches(".wc-trailer-close"));
            await trailer.locator(".wc-trailer-close").click();
            await page.waitForFunction(()=>document.activeElement?.matches(".wc-trailer-cover"));
            if(await frame.locator("iframe").count())throw Error("Trailer remained open");
            report.flows.push([lang,name,390,"trailer"]);
          }
          if(lang==="es"){
            await page.setViewportSize({width:390,height:844});
            if(name==="rankings"){
              const picker=page.locator('main button[aria-haspopup=listbox]');
              // A single month has no picker. Both views must still be available.
              const hasPicker=await picker.isVisible();
              if(hasPicker){
                await picker.click();
                await page.getByRole("listbox").waitFor();
                await page.screenshot({path:out+"/months.png",animations:"disabled"});
                await page.keyboard.press("Escape");
                await page.getByRole("listbox").waitFor({state:"hidden"});
              }
              await page.getByRole("button",{name:"Histórico",exact:true}).click();
              await page.getByRole("button",{name:"Histórico",exact:true,pressed:true}).waitFor();
              const pvp=page.getByRole("button",{name:"PvP",exact:true});
              await pvp.click();
              await page.locator('main button[aria-pressed=true]').filter({hasText:"PvP"}).waitFor();
              report.flows.push([lang,name,390,hasPicker?"picker + total + PvP":"total + PvP"]);
            }
            if(name==="armeria"){
              const input=page.locator('#armory-name');
              const row=page.locator('#armory-results a').filter({hasText:"Druidmasters"});
              await input.fill("  Druidmasters ");
              await input.press("Enter");
              await page.waitForURL(/search=Druidmasters(&|$)/);
              await row.waitFor();
              if (!await row.evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight))
                throw Error("The first search result is outside the viewport");
              await input.fill("Druid");
              await input.press("Enter");
              await page.waitForURL(/search=Druid(&|$)/);
              await row.tap();
              await page.locator('main a[href^="/armeria?search=Druid#"]').tap();
              await row.waitFor();
              if(await input.inputValue()!=="Druid")throw Error("Lost filter on profile return");
              await page.locator('#armory-search button[type=button]').tap();
              await page.waitForURL(url=>!url.searchParams.has("search"));
              if(await input.inputValue()!=="")throw Error("Search did not clear");
              // Type before the router has time to finish switching to page 2.
              await page.locator('#armory-results nav button:last-child').evaluate(button=>{
                button.click();
                const field=document.querySelector('#armory-name');
                Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(field,"Druid");
                field.dispatchEvent(new Event("input",{bubbles:true}));
              });
              await page.waitForURL(url=>url.searchParams.get("search")==="Druid"&&!url.searchParams.has("page"));
              await row.waitFor();
              if(await input.inputValue()!=="Druid")throw Error("Page change overwrote search");
              await page.locator('.site-footer a[href="/armeria"]').first().tap();
              await page.waitForURL(base+"/armeria");
              await page.waitForFunction(()=>document.querySelector("#armory-name")?.value==="" &&
                document.querySelectorAll("#armory-results li").length>1);
              report.flows.push([lang,name,390,"pasted name + visible result + partial search + profile return + clear + rapid pagination + reset"]);
            }
            if(name==="servidor"){
              const sections=page.locator(".page-section-mobile select");
              await sections.selectOption("experiencia");
              await page.waitForURL(/#experiencia$/);
              await page.waitForFunction(()=>{
                const top=document.querySelector("#experiencia").getBoundingClientRect().top;
                return top>=document.querySelector(".page-section-nav").getBoundingClientRect().bottom-1&&top<innerHeight*0.65;
              });
              await page.locator("#experiencia #pvp").waitFor();
              report.flows.push([lang,name,390,"section"]);
              await page.setViewportSize({width:1366,height:850});
              const tabs=page.locator('.wc-system-tabs [role="tab"]');
              await tabs.first().focus();
              for(const [key,index] of [["End",await tabs.count()-1],["ArrowDown",0],["ArrowDown",1],["Home",0]]){
                await page.keyboard.press(key);
                await page.waitForFunction(i=>{
                  const tab=document.querySelectorAll('.wc-system-tabs [role="tab"]')[i];
                  const panel=document.getElementById(tab.getAttribute("aria-controls"));
                  return tab===document.activeElement && tab.ariaSelected==="true" && panel?.getAttribute("role")==="tabpanel" && !panel.hidden;
                },index);
              }
              report.flows.push([lang,name,1366,"systems-keyboard"]);
            }
            if(name==="personaje" || name==="showroom"){
              const controls=page.locator("main [class*=controls]").first();
              await controls.scrollIntoViewIfNeeded();
              const buttons=controls.locator("button");
              if(await buttons.count()!==6)throw Error("Viewer controls");
              const row=await buttons.evaluateAll(list=>new Set(list.map(b=>b.getBoundingClientRect().top)).size);
              if(row!==1)throw Error("Misaligned viewer controls");
              report.flows.push([lang,name,390,"viewer layout"]);
              if(process.env.QA_3D==="1"){
                await controls.locator("button:enabled").first().waitFor({timeout:45000});
                const stage=page.locator('main [role=group][tabindex="0"] canvas').first();
                await stage.waitFor();
                const pause=controls.locator("button[aria-pressed]");
                const initial=await pause.getAttribute("aria-pressed");
                await pause.tap();
                if(initial===await pause.getAttribute("aria-pressed"))throw Error("Viewer did not toggle playback");
                for(const i of [0,1,2,3,5])await buttons.nth(i).tap();
                await stage.evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
                await page.screenshot({path:out+"/"+name+"-viewer.png",animations:"disabled"});
                await pause.tap();
                report.flows.push([lang,name,390,"3D controls"]);
              }
            }
            if(name==="entrar"||name==="registro"){
              await page.locator('form input:not([type=hidden])').first().focus();
              const sizes=await page.locator('form input:not([type=hidden],[type=checkbox])').evaluateAll(nodes=>nodes.map(el=>parseFloat(getComputedStyle(el).fontSize)));
              if(sizes.some(n=>n<16))throw Error("Small input");
              report.flows.push([lang,name,390,"input"]);
            }
          }
        } catch(e){report.errors.push({lang,name,error:e.message.slice(0,200)});}
        console.log(lang,name,report.checks.length);
      }
      await ctx.close();
    }
    await Promise.all([worker(),worker()]);
    await save();
  }
} finally {await browser.close();await save();}
const issues=report.checks.filter(r=>r.overflow||r.outside.length||r.overlap.length||r.clipped.length||r.splitWords.length||r.broken.length||r.unnamed||!r.title);
console.log("checked",report.checks.length,"layout issues",issues.length,"errors",report.errors.length,"failed responses",report.failures.length);
if(issues.length||report.errors.length||report.failures.length)process.exitCode=1;
