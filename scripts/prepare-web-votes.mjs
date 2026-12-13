import { get, put } from '@vercel/blob';
import { privateStore, votePaths } from '../src/lib/voting/web-ledger.ts';
import { verifyVoteAccounting } from './verify-vote-accounting.mjs';

// Only bootstrap a brand new store. A partial set is a fault, never a request
// to replace missing balances. No existing ledger is overwritten by a build.
async function prepare(storeId) {
  const options = { storeId, access: 'private' };
  const store = privateStore(storeId);
  const missing = [];
  for (const path of votePaths) {
    const result = await get(path, { ...options, useCache: false });
    if (!result) missing.push(path);
    else await result.stream.cancel();
  }
  if (missing.length && missing.length !== votePaths.length) throw Error('Incomplete vote store');
  for (const path of missing) {
    await put(path, JSON.stringify({version:1, accounts:{}}), {
      ...options, contentType:'application/json', addRandomSuffix:false, allowOverwrite:false,
    });
  }
  await verifyVoteAccounting(store);
  console.log('Vote Coins: private store and monthly rankings verified.');
}

if (process.env.VERCEL_ENV === 'production' && process.env.BLACKOUT_VOTES_STORE_ID) {
  try {
    if (process.env.VOTE_CLICKS_ENABLED === 'true') throw Error('Multiple vote stores');
    await prepare(process.env.BLACKOUT_VOTES_STORE_ID);
  } catch (error) {
    console.error('Vote Coins: could not validate the private store.', error.constructor.name);
    process.exitCode = 1;
  }
}
