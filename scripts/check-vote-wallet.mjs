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
    key, nextVoteAt: key === "x100top" ? "2026-12-12T12:00:00Z" : null,
  })),
};
const render = (props = {}) => renderToStaticMarkup(createElement(VoteWallet, {
  language: "en", summary, remaining: () => 42277, status: "", failed: false,
  busy: false, blocked: null, onRefresh() {}, onOpen() {}, ...props,
}));

test("returning voters see their credit and clock without another external action", () => {
  for (const [language, saved] of [["es", "Punto guardado"], ["en", "Coin credited"], ["pt", "Ponto registrado"]]) {
    const html = render({ language });
    assert.ok(html.includes(saved));
    assert.match(html, /X100Top/);
    assert.match(html, /\+1/);
    assert.match(html, /11:44:37/);
    assert.match(html, /href="\/cuenta#vote-coins"/);
    assert.doesNotMatch(html, /target="_blank"|href="https:|complete vote|completa el voto/i);
  }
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
