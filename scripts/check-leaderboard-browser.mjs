// node --import tsx scripts/check-leaderboard-browser.mjs [base URL]
// Intercept all API requests. No credentials, real accounts or votes are used.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { rankingCopy } from "../src/lib/rankings/copy.ts";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE || "playwright-core");
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const base = new URL(process.argv[2] || "http://127.0.0.1:4197").origin;
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH || (existsSync(edge) ? edge : undefined), headless: true });
const url = base + "/armeria/clasificaciones?category=votes";
const errors = [];
try {
  for (const [width, lang, staff] of [[1280,"es",true],[390,"en",true],[320,"pt"],[768,"it"],[360,"ru"],[1440,"de"],[390,"es",true]]) {
    const c = rankingCopy[lang];
    const context = await browser.newContext({ viewport: {width, height: 900}, serviceWorkers: "block" });
    await context.addCookies([{ name: "lang", value: lang, url: base }]);
    let restored = false, calls = 0, players = 0;
    await context.route("**/*", route => {
      const req = route.request(), target = new URL(req.url());
      if (target.pathname === "/api/v1/me/game-account") {
        return route.fulfill({ json: { username: "test", accountId: staff ? 1 : 2, portalRole: staff ? "ADMIN" : "PLAYER" } });
      }
      if (target.pathname === "/api/rankings") {
        assert.equal(req.headers().authorization, undefined);
        assert.equal(target.searchParams.get("category"), "votes");
        if (++calls === 1) return route.fulfill({ status: 503, json: {code: "temporarily_unavailable"} });
        const total = target.searchParams.get("scope") === "total";
        const fetchedAt = new Date().toISOString();
        const month = target.searchParams.get("month") || fetchedAt.slice(0,7);
        const entries = Array.from({length: players}, (_,i) => ({
          rank: i+1, name: "Player" + i, score: String((restored ? 99 : 13) - i)
        }));
        return route.fulfill({ json: {
          metric: "votes", month, months: [month], coverage: total ? "lifetime" : "account_clicks",
          groupBy: "account", voteCoins: true, state: total || restored ? "ready" : "partial", voteArchivePending: !total && !restored,
          voteCoverageStart: restored ? undefined : month + "-01T08:11:35Z",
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
    await page.goto(url, {waitUntil:"domcontentloaded"});
    const rows = board.locator("ol[data-metric=votes] li");
    const vacancies = board.getByText(c.openPosition,{exact:true});
    await rows.nth(9).waitFor();
    assert.equal(await board.getByRole("button",{name:c.currentBalance,exact:true}).getAttribute("aria-pressed"),"true");
    await board.getByText(c.coinsTotal,{exact:true}).waitFor();
    assert.equal(await vacancies.count(),10);
    assert.equal(await rows.locator("strong").count(),0);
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
      assert.equal(await vacancies.count(),9);
    }
    players=10;
    await board.getByRole("button",{name:c.refresh,exact:true}).click();
    await rows.nth(9).getByText("Player9",{exact:true}).waitFor();
    assert.equal(await vacancies.count(),0);
    const top = await rows.allTextContents();
    await check();
    await context.addInitScript(role => localStorage.setItem("blackout_wow_auth",JSON.stringify({
      accessToken:"isolated",refreshToken:null,portalRole:role
    })), staff ? "ADMIN" : "PLAYER");
    await page.reload({waitUntil:"domcontentloaded"});
    await rows.nth(9).waitFor();
    assert.deepEqual(await rows.allTextContents(),top);
    await check();
    await board.getByRole("button",{name:c.thisMonth,exact:true}).click();
    await board.getByText(c.coinsMonth,{exact:true}).waitFor();
    await rows.nth(9).waitFor();
    assert.ok((await rows.first().textContent()).includes(c.column.votes));
    await check();
    restored = true;
    await board.getByRole("button",{name:c.currentBalance,exact:true}).click();
    await rows.first().getByText("99",{exact:true}).waitFor();
    assert.ok((await rows.first().textContent()).includes(c.column.votes));
    await board.getByText(c.coinsTotal,{exact:true}).waitFor();
    await check();
    await context.close();
    console.log(lang, width, "OK");
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
