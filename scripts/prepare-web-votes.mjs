import { privateStore, validateVoteLedger, votePaths } from '../src/lib/voting/web-ledger.ts';
import { mysqlVoteStore } from '../src/lib/voting/mysql-store.ts';
import { verifyVoteAccounting } from './verify-vote-accounting.mjs';

// A deployment must not create blank wallets, consume a write quota or migrate
// live balances. When SQL hasn't been seeded, verify the frozen source instead.
if (process.env.VERCEL_ENV === 'production' && process.env.BLACKOUT_VOTES_STORE_ID) {
  if (process.env.VOTE_CLICKS_ENABLED === 'true') throw Error('Multiple vote stores');
  const archive = privateStore(process.env.BLACKOUT_VOTES_STORE_ID);
  const unseeded = new Error('Pending migration');
  const target = mysqlVoteStore({ read: async () => { throw unseeded; } },
    votePaths, validateVoteLedger, undefined, async () => { throw Error('Read only'); });
  let source = 'MySQL';
  try {
    try { await verifyVoteAccounting(target); }
    catch (error) {
      if (error !== unseeded) throw error;
      source = 'Blob archive';
      await verifyVoteAccounting(archive);
    }
    console.log('Vote Coins: balances and rankings verified, source:', source);
  } catch (error) {
    // Keep the site and directory deployable during a provider outage. The
    // runtime still refuses to credit anything without a valid full ledger.
    if (error?.code === 'invalid_ledger' ||
        ['Misplaced vote wallet','Repeated vote receipt','Vote totals do not match standings'].includes(error?.message))
      throw error;
    console.warn('Vote Coins: read check unavailable, source:', source, error?.constructor?.name);
  }
}
