import { randomUUID } from 'node:crypto';
import { del, get, put } from '@vercel/blob';
import { privateStore, votePaths, webLedger } from '../src/lib/voting/web-ledger.ts';
import { verifyVoteAccounting } from './verify-vote-accounting.mjs';

// Exercise the real read/modify/write path on a disposable private object.
// Never pass a live shard path to a write or put a test event in a player's wallet.
async function checkWrites(options, store) {
  const path = 'checks/vote-' + randomUUID() + '.json';
  const account = 'check-' + randomUUID();
  const events = Array.from({length: 96}, (_, i) => [i + 1, 'topg', randomUUID()]);
  const fixture = { version:1, accounts:{ ['0'.repeat(64)]: { alias:'VC-0000000000', events } } };
  const configs = Object.fromEntries(["topg","gtop100"].map(key => [key, { key, voteUrl:"https://example.invalid/?p={token}" }]));
  const isolated = webLedger({
    read: () => store.read(path),
    replace: (_, ledger, etag) => store.replace(path, ledger, etag),
  }, undefined, configs);
  const created = await put(path, JSON.stringify(fixture), {
    ...options, contentType:'application/json', addRandomSuffix:false, allowOverwrite:false,
  });
  try {
    const raw = await get(path, { ...options, useCache:false });
    await raw?.stream?.cancel();
    const before = await store.read(path);
    console.log('Vote write check: default weak=%s, default matches=%s, identity matches=%s',
      raw?.blob.etag.startsWith('W/'), raw?.blob.etag === created.etag, before.etag === created.etag);
    async function prepare(key) {
      const pending = await isolated.start(account, key);
      if (pending.credited || pending.providers.find(site => site.key === key).nextVoteAt) throw Error("Early reward");
      const token = new URL(pending.url).searchParams.get("p");
      return { token, eventId: token, votedAt: null };
    }
    const proof = await prepare("topg");
    const receipt = await isolated.confirm("topg", proof);
    const replay = await isolated.confirm("topg", proof);
    const next = await isolated.confirm("gtop100", await prepare("gtop100"));
    const saved = await isolated.balance(account);
    if (!receipt.credited || replay.code !== 'already_recorded' || !next.credited ||
        saved.balance !== '2' || saved.history.length !== 2 ||
        !saved.providers.filter(p => ['topg','gtop100'].includes(p.key)).every(p => p.nextVoteAt))
      throw Error('Vote write check failed');
    console.log('Vote write check passed: two credits, replay, history and cooldowns.');
  } finally {
    await del(path, { storeId:options.storeId });
  }
}

// Only bootstrap a brand new store. A partial set is a fault, never a request
// to replace missing balances. No existing ledger is overwritten by a build.
async function prepare(storeId) {
  const options = { storeId, access: 'private' };
  const store = privateStore(storeId);
  const missing = [];
  let weak = 0;
  for (const path of votePaths) {
    const result = await get(path, { ...options, useCache: false });
    if (!result) missing.push(path);
    else {
      if (result.blob.etag.startsWith('W/')) weak++;
      await result.stream.cancel();
    }
  }
  if (missing.length && missing.length !== votePaths.length) throw Error('Incomplete vote store');
  for (const path of missing) {
    await put(path, JSON.stringify({version:1, accounts:{}}), {
      ...options, contentType:'application/json', addRandomSuffix:false, allowOverwrite:false,
    });
  }
  await verifyVoteAccounting(store);
  console.log('Vote read check: weak validators on default reads:', weak);
  await checkWrites(options, store);
  console.log('Vote Coins: private store and monthly rankings verified.');
}

if (process.env.VERCEL_ENV === 'production' && process.env.BLACKOUT_VOTES_STORE_ID) {
  try {
    if (process.env.VOTE_CLICKS_ENABLED === 'true') throw Error('Multiple vote stores');
    await prepare(process.env.BLACKOUT_VOTES_STORE_ID);
  } catch (error) {
    console.error('Vote Coins: could not validate the private store.', error.constructor.name,
      error.constructor.name === 'VoteError' ? error.code : '');
    process.exitCode = 1;
  }
}
