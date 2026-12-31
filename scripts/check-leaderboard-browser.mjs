// node --import tsx scripts/check-leaderboard-browser.mjs [base URL]
// Intercept all API requests. No credentials, real accounts or votes are used.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { rankingCopy } from "../src/lib/rankings/copy.ts";
import { voteWalletCopy } from "../src/lib/voting/wallet-copy.ts";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || "playwright-core");
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const base = new URL(process.argv[2] || "http://127.0.0.1:4197").origin;
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined), headless: true });
const url = base + "/armeria/clasificaciones?category=votes";
const errors = [];
try {
  for (const [width, lang, staff] of [[1280,"es",true],[390,"en",true],[320,"pt"],[768,"it"],[360,"ru"],[1440,"de"],[320,"fr"],[390,"es",true]]) {
    const c = rankingCopy[lang];
    const context = await browser.newContext({ viewport: {width, height: 900}, serviceWorkers: "block" });
    await context.addCookies([{ name: "lang", value: lang, url: base }]);
    let restored = false, calls = 0, players = 0, checkOtherBoards = false;
    await context.route("**/*", route => {
      const req = route.request(), target = new URL(req.url());
      if (target.pathname === "/api/v1/me/game-account") {
        return route.fulfill({ json: { username: "test", accountId: staff ? 1 : 2, portalRole: staff ? "ADMIN" : "PLAYER" } });
      }
      if (target.pathname === "/api/rankings") {
        assert.equal(req.headers().authorization, undefined);
        const metric = target.searchParams.get("category");
        if (!checkOtherBoards) assert.equal(metric, "votes");
        assert.ok(!target.searchParams.has("lang"));
        if (++calls === 1) return route.fulfill({ status: 503, json: {code: "temporarily_unavailable"} });
        const total = target.searchParams.get("scope") === "total";
        const fetchedAt = new Date().toISOString();
        const month = target.searchParams.get("month") || fetchedAt.slice(0,7);
        const entries = Array.from({length: total ? 10 : players}, (_,i) => ({
          rank: i+1, name: "Player" + i, score: String((total ? restored ? 99 : 77 : 13) - i)
        }));
        return route.fulfill({ json: {
          metric, month, months: [month, "2026-11"],
          coverage: total ? "lifetime" : metric === "votes" ? "account_clicks" : metric === "playtime" ? "account_hours" : "verified_counts",
          groupBy: ["votes", "playtime"].includes(metric) ? "account" : undefined,
          voteBasis: metric === "votes" && players === 10 ? "credits" : undefined,
          state: restored ? "ready" : "partial", voteArchivePending: metric === "votes" && !restored,
          voteCoverageStart: restored || metric !== "votes" ? undefined : month + "-01T08:11:35Z",
          trackingSince: null, lastRecordedAt: null, fetchedAt, entries
        }});
      }
      if (target.origin !== base || req.method() !== "GET" || target.pathname.startsWith("/api/") || req.headers().authorization) {
        return route.abort();
      }
      return route.continue();
    });
    const page = await context.newPage();
    page.on("pageerror", e => errors.push(e.message));
    page.setDefaultTimeout(11000);
    const board = page.locator("section[aria-labelledby=ranking-heading]:visible");
    const check = async () => {
      assert.equal(await board.getByText(c.error,{exact:true}).count(), 0);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      assert.equal(await board.locator("a[href^='/login']").count(),0);
      await page.waitForFunction(() => document.querySelectorAll("section[aria-labelledby=ranking-heading]").length === 1);
      assert.ok(!(await board.textContent()).includes("{date}"));
    };
    const checkHeading = async metric => {
      const header = board.locator("header");
      await header.locator("p").waitFor({state:"visible"});
      assert.equal((await header.locator("h2").textContent()).trim(), c.top + " · " + c.categories[metric]);
      const overview = metric === "playtime" ? c.hoursNote : metric === "pvp" ? c.overview.honor :
        metric === "votes" && players === 10 ? c.overview.credits : c.overview[metric];
      assert.deepEqual(await header.locator("p:visible").allTextContents(), [overview]);
      assert.equal(await header.locator("h2 ~ span").count(), 0);
      assert.equal(await board.locator("details[open]").count(), 0);
      assert.ok(!(await board.innerText()).includes(c.creditsRule));
      assert.equal(new URL(page.url()).searchParams.get("lang"),lang);
      await check();
    };
    await page.goto(url+"&lang="+lang, {waitUntil:"domcontentloaded"});
    const tokenButton = page.getByRole("button",{name:c.categories.votes,exact:true});
    await tokenButton.locator('[data-item-id="61029"] img').waitFor();
    const rows = board.locator("ol[data-metric=votes] li");
    const monthly = board.getByRole("button",{name:c.thisMonth,exact:true});
    const lifetime = board.getByRole("button",{name:c.total,exact:true});
    await board.getByText(c.noRecentVotes,{exact:true}).waitFor();
    await tokenButton.hover();
    const tip = page.getByRole("tooltip");
    await tip.getByText("#61029",{exact:true}).waitFor();
    assert.equal(await tip.getByText(voteWalletCopy(lang).total,{exact:true}).count(),0,"the public token card cannot contain a personal balance");
    const box = await tip.boundingBox(), controls = await monthly.boundingBox();
    assert.ok(box.y + box.height <= controls.y || box.x >= controls.x+controls.width ||
      box.x+box.width <= controls.x || box.y >= controls.y+controls.height,"the token card must not cover the month switch");
    await page.keyboard.press("Escape");
    await tip.waitFor({state:"detached"});
    assert.equal(await monthly.getAttribute("aria-pressed"),"true");
    assert.equal(await rows.count(),0);
    await checkHeading("votes");
    await board.locator("a[href='/votar']").waitFor();
    assert.equal(calls,2);
    await check();
    if(lang==="es" && width===1280){
      players=1;
      await page.evaluate(()=>{
        const updates=new BroadcastChannel("blackout-vote-coins");
        updates.postMessage("changed");
        updates.close();
      });
      await rows.first().getByText("Player0",{exact:true}).waitFor();
      assert.equal(await rows.count(),1);
    }
    players=10;
    await board.getByRole("button",{name:c.refresh,exact:true}).click();
    await rows.nth(9).getByText("Player9",{exact:true}).waitFor();
    assert.equal(await rows.count(),10);
    await rows.first().getByText("13",{exact:true}).waitFor();
    await checkHeading("votes");
    assert.equal(await board.locator("ol li").first().getByText(c.account,{exact:true}).count(),0);
    await board.getByText(c.calculation,{exact:true}).click();
    await board.getByText(c.creditsRule,{exact:true}).waitFor();
    await board.getByText(c.partialMonth,{exact:true}).waitFor();
    await board.getByText(c.calculation,{exact:true}).click();
    const top = await rows.allTextContents();
    await check();
    await context.addInitScript(role => localStorage.setItem("blackout_wow_auth",JSON.stringify({
      accessToken:"isolated",refreshToken:null,portalRole:role
    })), staff ? "ADMIN" : "PLAYER");
    await page.reload({waitUntil:"domcontentloaded"});
    await rows.nth(9).waitFor();
    assert.deepEqual(await rows.allTextContents(),top);
    await check();
    await lifetime.click();
    await rows.first().getByText("77",{exact:true}).waitFor();
    assert.equal(await lifetime.getAttribute("aria-pressed"),"true");
    assert.equal(new URL(page.url()).searchParams.get("scope"),"total");
    await checkHeading("votes");
    await board.getByText(c.calculation,{exact:true}).click();
    await board.getByText(c.partialTotal,{exact:true}).waitFor();
    await board.getByText(c.calculation,{exact:true}).click();
    assert.ok((await rows.first().textContent()).includes("Vote Tokens"));
    await check();
    restored = true;
    await board.getByRole("button",{name:c.refresh,exact:true}).click();
    await rows.first().getByText("99",{exact:true}).waitFor();
    assert.ok((await rows.first().textContent()).includes("Vote Tokens"));
    await checkHeading("votes");
    assert.equal(await board.getByText(c.partialTotal,{exact:true}).count(),0);
    await check();
    await monthly.click();
    await rows.first().getByText("13",{exact:true}).waitFor();
    assert.equal(new URL(page.url()).searchParams.has("scope"),false);
    assert.equal(await monthly.getAttribute("aria-pressed"),"true");
    assert.deepEqual(await rows.allTextContents(),top);
    await check();
    checkOtherBoards = true;
    restored = false;
    for (const metric of ["creatures","pvp","playtime"]) {
      await page.getByRole("group",{name:c.title,exact:true}).getByRole("button",{name:c.categories[metric],exact:true}).click();
      const last = board.locator('ol[data-metric="'+metric+'"] li').nth(9);
      await last.waitFor();
      await checkHeading(metric);
      await lifetime.click();
      await last.waitFor();
      await checkHeading(metric);
      await monthly.click();
      await last.waitFor();
      await checkHeading(metric);
      await board.getByText(c.calculation,{exact:true}).click();
      const rule = metric === "pvp" ? c.honorDetail : metric === "playtime" ? c.accountNote : c.creaturesDetail;
      await board.getByText(rule,{exact:true}).waitFor();
      await board.getByText(c.records,{exact:true}).click();
      await board.getByText(c.rules,{exact:true}).waitFor();
      await check();
    }
    await board.locator('button[aria-haspopup="listbox"]').click();
    await page.getByRole("option").last().click();
    await board.locator('ol[data-metric="playtime"] li').nth(9).waitFor();
    assert.equal(new URL(page.url()).searchParams.get("month"),"2026-11");
    await checkHeading("playtime");
    await context.close();
    console.log(lang, width, "OK");
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
