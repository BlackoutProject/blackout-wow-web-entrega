import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { voteProgress } from "../src/lib/voting/site-progress.ts";
import { voteDirectory } from "../src/lib/voting/directory.ts";
import { formatVoteCountdown } from "../src/lib/voting/use-vote-clock.ts";

// Node renders the real component without the Next.js CSS loader.
const require = createRequire(import.meta.url);
require.extensions[".css"] = module => { module.exports = {}; };
const { VoteWallet } = require("../src/components/VoteWallet.tsx");
const { VoteSiteStatus } = require("../src/components/VoteSiteStatus.tsx");
delete require.extensions[".css"];

const count = voteDirectory.length;
const summary = {
  balance: "1",
  serverNow: "2026-12-12T00:00:00Z",
  history: [{ id: "1", provider: "X100Top", points: 1, at: "2026-12-12T00:00:00Z" }],
  providers: voteDirectory.map(({ key }) => ({
    key, verification:"check", nextVoteAt: key === "x100top" ? "2026-12-12T12:00:00Z" : null,
  })),
};
const render = (props = {}) => renderToStaticMarkup(createElement(VoteWallet, {
  language: "en", summary, remaining: () => 42277, status: "", failed: false,
  busy: false, blocked: null, onRefresh() {}, onOpen() {}, ...props,
}));

test("the Blackout item labels existing account balances in all seven languages", () => {
  for (const language of ["es", "en", "pt", "ru", "it", "de", "fr"]) {
    for (const balance of ["0", "1", "310"]) {
      const html = render({ language, summary: { ...summary, balance, history: [] } });
      assert.match(html, /data-item-id="61029"/);
      assert.match(html, /src="\/vote-token-61029.png"/);
      assert.ok(html.includes(`<strong>${balance}</strong> <span>Vote Token${balance === "1" ? "" : "s"}</span>`));
      assert.doesNotMatch(html, /Vote Coins?|Vote Points?/i);
    }
  }
});

test("the receipt belongs to the displayed balance and availability counts sites", () => {
  for (const [language, saved, available] of [
    ["es", "Ya está incluido en tu saldo.", `${count-1} de ${count} sitios`],
    ["en", "Already included in your balance.", `${count-1} of ${count} sites`],
    ["pt", "Já está incluído no seu saldo.", `${count-1} de ${count} sites`],
  ]) {
    const html = render({ language });
    assert.ok(html.includes(saved));
    assert.ok(html.includes(available));
    assert.match(html, /X100Top/);
    assert.match(html, /\+1 Vote Token/);
    assert.doesNotMatch(html, /<time/);
    assert.match(html, /href="\/cuenta#vote-coins"/);
    assert.doesNotMatch(html, /target="_blank"|href="https:|complete vote|completa el voto/i);
  }
});

test("available sites are distinct from the balance even before the first vote", () => {
  const providers = voteDirectory.map(({key}) => ({key,verification:"check",nextVoteAt:null}));
  const html = render({language:"es",summary:{...summary, balance:"0",history:[],providers}});
  assert.match(html, /Puedes ganar 1 Vote Token en cada sitio/);
  assert.ok(!html.includes(`${count} de ${count}`));
  assert.doesNotMatch(html, /<time|incluido/);
});

test("when all sites are waiting, show the earliest reward and keep the last coin in the balance", () => {
  const providers = voteDirectory.map(({key}) => ({
    key, verification:"check", nextVoteAt: key === "topg" ? "2026-12-12T01:00:00Z" : "2026-12-12T12:00:00Z",
  }));
  const data = {...summary, providers, balance:"21", history:[{...summary.history[0],provider:"PrivateServerIndex"}]};
  const remaining = next => (Date.parse(next) - Date.parse(summary.serverNow))/1000;
  const html = render({language:"es", summary:data, remaining});
  assert.match(html, /<strong>21<\/strong> <span>Vote Tokens/);
  assert.match(html, /\+1 Vote Token de PrivateServerIndex/);
  assert.match(html, /Ya recibiste un token de cada sitio/);
  assert.match(html, /01:00:00/);
  assert.doesNotMatch(html, /12:00:00|En espera|Punto guardado/);
  const atDeadline = next => remaining(next)-3600;
  const checking = render({language:"es",summary:data,remaining:atDeadline});
  assert.ok(!checking.includes(`1 de ${count} sitios`));
  assert.doesNotMatch(checking, /<time/);
  const refreshed = {...data,providers:providers.map(p=>p.key==="topg"?{...p,nextVoteAt:null}:p)};
  const unlocked = render({language:"es",summary:refreshed,remaining:atDeadline});
  assert.ok(unlocked.includes(`1 de ${count} sitios`));
  assert.doesNotMatch(unlocked, /<time/);
});

test("a blocked tab offers exactly one direct link and never awards another coin", () => {
  const html = render({ blocked: "x100top" });
  assert.equal(html.match(/target="_blank"/g)?.length, 1);
  assert.ok(html.includes(voteDirectory.find(site => site.key === "x100top").url));
  assert.equal(html.match(/\+1/g)?.length, 1);
});

test("empty, expired and unavailable balances never claim a new credit", () => {
  const expired = summary.providers.map(p => ({ ...p, nextVoteAt: null }));
  for (const data of [null, { ...summary, history: [], balance: "0" }, { ...summary, providers: expired }]) {
    assert.doesNotMatch(render({ summary: data }), /Coin credited|Next vote in|X100Top|\+1/);
  }
});

test("the clock keeps short intervals precise and monthly intervals readable", () => {
  assert.equal(formatVoteCountdown(0), "00:00:00");
  assert.equal(formatVoteCountdown(86400), "24:00:00");
  assert.equal(formatVoteCountdown(19 * 86400 + 3661), "19d 01:01:01");
});

test("support links never show old receipts as fresh rewards or start a countdown",()=>{
  const data = {...summary, providers:summary.providers.map(p=>({...p,verification:null}))};
  const html = render({summary:data});
  assert.doesNotMatch(html,/each site|every site|X100Top|<time|\+1 Vote Token/);
  assert.match(html,/View history/);
});

test("account progress honors per-account reward eligibility, receipts and server expiry", () => {
  const hour = "2026-12-12T01:00:00Z";
  const minute = "2026-12-12T00:01:00Z";
  const data = { balance: null, providers: [
    {key:"xtremetop100", verification:"click", nextVoteAt:null, pending:true},
    {key:"gtop100", verification:null, nextVoteAt:minute},
    {key:"topg", verification:"click", nextVoteAt:minute, pending:true},
    {key:"rulocus", verification:"click", nextVoteAt:hour, pending:false},
    {key:"serveurprive", verification:"click", nextVoteAt:hour},
  ] };
  const time = date => date === hour ? 3600 : date ? 60 : 0;
  const snapshot = JSON.stringify(data);
  const a = voteProgress(data,time);
  assert.deepEqual(a.sites.map(s => s.state), ["available","pending","credited","pending"]);
  assert.deepEqual([a.available,a.pending,a.credited,a.next,a.expiryKey],[1,2,1,60,""]);
  const b = voteProgress(data,date => date === hour ? 3540 : 0);
  assert.equal(b.sites[1].state, "checking");
  assert.equal(b.available,1);
  assert.equal(b.next,3540);
  assert.equal(b.expiryKey,"topg" + minute);
  assert.equal(JSON.stringify(data),snapshot);
});

test("no reward sites means no possible credits and no countdown", () => {
  const a = voteProgress({balance:"93",providers:[
    {key:"gtop100", verification:null, nextVoteAt:null},
  ]}, () => 0);
  assert.deepEqual([a.sites.length,a.available,a.credited,a.pending,a.next,a.expiryKey],[0,0,0,0,null,""]);
});

test("ready and cooling providers have separate counts, including delayed verification methods", () => {
  const a = voteProgress({balance:"100",providers:[
    {key:"topg", verification:"check", nextVoteAt:null},
    {key:"gtop100", verification:"callback", nextVoteAt:"2026-12-12T00:01:00Z"},
  ]}, date => date ? 60 : 0);
  assert.deepEqual([a.sites.length,a.available,a.credited,a.pending,a.next],[2,1,1,0,60]);
});

test("account view separates deliveries from rewards in all supported languages", () => {
  const data = {...summary, providers:[
    {key:"topg", verification:"click", nextVoteAt:null},
    {key:"gtop100", verification:"callback", nextVoteAt:"2026-12-12T01:00:00Z"},
    {key:"rulocus", verification:null, nextVoteAt:null},
  ]};
  for (const language of ["es","en","pt","it","fr","ru","de"]) {
    const draw = summary => renderToStaticMarkup(createElement(VoteSiteStatus, {
      summary, language, refresh: async () => {}, ready:true,
    }));
    const html = draw({...data, mailbox:{sent:17, recent:[], characters:[]}});
    assert.match(html,/1 \/ 2/);
    assert.match(html,/17 Vote Tokens/);
    assert.match(html,/01:00:00/);
    assert.match(html,/TopG/);
    assert.match(html,/GTop100/);
    assert.doesNotMatch(html,/RULOCUS|undefined|NaN/);
    assert.doesNotMatch(draw({...data, receivedOnly:true}),/17 Vote Tokens/);
  }
});
