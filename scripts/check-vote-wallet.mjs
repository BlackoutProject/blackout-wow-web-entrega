import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { voteDirectory } from "../src/lib/voting/directory.ts";
import { formatVoteCountdown } from "../src/lib/voting/use-vote-clock.ts";

// Node renders the real component without the Next.js CSS loader.
const require = createRequire(import.meta.url);
require.extensions[".css"] = module => { module.exports = {}; };
const { VoteWallet } = require("../src/components/VoteWallet.tsx");
delete require.extensions[".css"];

const summary = {
  balance: "1",
  serverNow: "2026-12-12T00:00:00Z",
  history: [{ id: "1", provider: "X100Top", points: 1, at: "2026-12-12T00:00:00Z" }],
  providers: voteDirectory.map(({ key }) => ({
    key, verifiable:true, nextVoteAt: key === "x100top" ? "2026-12-12T12:00:00Z" : null,
  })),
};
const render = (props = {}) => renderToStaticMarkup(createElement(VoteWallet, {
  language: "en", summary, remaining: () => 42277, status: "", failed: false,
  busy: false, blocked: null, onRefresh() {}, onOpen() {}, ...props,
}));

test("the receipt belongs to the displayed balance and availability counts sites", () => {
  for (const [language, saved, available] of [
    ["es", "Ya está incluida en tu saldo.", "10 de 11 sitios"],
    ["en", "Already included in your balance.", "10 of 11 sites"],
    ["pt", "Já está incluída no seu saldo.", "10 de 11 sites"],
  ]) {
    const html = render({ language });
    assert.ok(html.includes(saved));
    assert.ok(html.includes(available));
    assert.match(html, /X100Top/);
    assert.match(html, /\+1 Vote Coin/);
    assert.doesNotMatch(html, /<time/);
    assert.match(html, /href="\/cuenta#vote-coins"/);
    assert.doesNotMatch(html, /target="_blank"|href="https:|complete vote|completa el voto/i);
  }
});

test("available sites are distinct from the balance even before the first vote", () => {
  const providers = voteDirectory.map(({key}) => ({key,verifiable:key==='gamestop200',nextVoteAt:null}));
  const html = render({language:"es",summary:{...summary, balance:"0",history:[],providers}});
  assert.match(html, /Puedes ganar monedas en 1 de 11 sitios/);
  assert.doesNotMatch(html, /11 de 11|<time|incluida/);
});

test("when all sites are waiting, show the earliest reward and keep the last coin in the balance", () => {
  const providers = voteDirectory.map(({key}) => ({
    key, verifiable:true, nextVoteAt: key === "topg" ? "2026-12-12T01:00:00Z" : "2026-12-12T12:00:00Z",
  }));
  const data = {...summary, providers, balance:"21", history:[{...summary.history[0],provider:"PrivateServerIndex"}]};
  const remaining = next => (Date.parse(next) - Date.parse(summary.serverNow))/1000;
  const html = render({language:"es", summary:data, remaining});
  assert.match(html, /<strong>21<\/strong> <span>Vote Coins/);
  assert.match(html, /\+1 Vote Coin de PrivateServerIndex/);
  assert.match(html, /Próximo sitio disponible en/);
  assert.match(html, /01:00:00/);
  assert.doesNotMatch(html, /12:00:00|En espera|Punto guardado/);
  const unlocked = render({language:"es",summary:data,remaining:next=>remaining(next)-3600});
  assert.match(unlocked, /1 de 11 sitios/);
  assert.doesNotMatch(unlocked, /<time/);
});

test("a blocked tab offers exactly one direct link and never awards another coin", () => {
  const html = render({ blocked: {key:"x100top",url:"https://x100top.com/vote/blackout-wow-custom/?user=opaque"} });
  assert.equal(html.match(/target="_blank"/g)?.length, 1);
  assert.ok(html.includes("/vote/blackout-wow-custom/?user=opaque"));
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
