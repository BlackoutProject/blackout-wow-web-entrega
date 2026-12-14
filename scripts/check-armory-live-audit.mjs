import test from 'node:test';
import assert from 'node:assert/strict';
import { auditArmory } from './lib/armory-live-audit.mjs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
const now = new Date('2026-12-12T15:40:00Z');
const sample = { source: 'new', id: 3, name: 'Pewpewpain' };
function fixture(change = body => body) {
  return async (url, options) => {
    assert.equal(options.method, 'GET');
    const path = url.pathname;
    if (path.startsWith('/armory-v1/')) {
      const bytes = Buffer.alloc(24); bytes.write('WDBC');
      bytes.writeUInt32LE(1, 4); bytes.writeUInt32LE(1, 8); bytes.writeUInt32LE(4, 12);
      const pack = gzipSync(bytes), id = createHash('sha256').update(pack).digest('hex').slice(0,20);
      if (path.endsWith('.pack')) return new Response(pack);
      const tables = ['itemdisplayinfo','chrraces','charsections','charhairgeosets','characterfacialhairstyles','creaturedisplayinfo','creaturemodeldata'];
      return Response.json(Object.fromEntries(tables.map(t => ['dbfilesclient/' + t + '.dbc', [id, 0, bytes.length]])));
    }
    if (path.endsWith('/new/0') || url.searchParams.get('search') === '%') return Response.json({ code: 'invalid_request' }, { status: 400 });
    if (path.includes('/original/')) return Response.json({ code: 'not_found' }, { status: 404 });
    if (path.includes('/new/')) return Response.json(change({ character: sample, equipment: [], stats: {}, appearance: {}, transmogs: [], fetchedAt: now.toISOString() }));
    const pop = { total: 1, factions: { alliance: 1, horde: 0, unknown: 0 }, races: [{ id: 1, count: 1 }], classes: [{ id: 1, count: 1 }] };
    return Response.json(change({ accounts: 1, characters: 1, matches: 1, page: 1, pageSize: 20, results: [sample], fetchedAt: now.toISOString(), demographics: { current: pop, community: pop } }));
  };
}
test('real response contracts and DBC headers pass without claiming visual completion', async () => {
  const report = await auditArmory('https://example.test', { fetcher: fixture(), now });
  assert.equal(report.apiAndEssentialAssetsPassed, true);
  assert.equal(report.visual3dVerified, false);
});
test('an HTML shell or an unavailable API cannot pass a live audit', async () => {
  for (const fetcher of [async () => new Response('<html>BLACKOUT</html>'), async () => Response.json({ code: 'unavailable' }, { status: 503 })]) {
    const report = await auditArmory('https://example.test', { fetcher, now });
    assert.equal(report.apiAndEssentialAssetsPassed, false);
    assert.equal(report.checks.find(row => row.name === 'profile_es').issue, 'blocked_by_directory_failure');
  }
});
test('export snapshots, stale timestamps and inconsistent populations fail even with HTTP 200', async () => {
  for (const change of [body => ({ ...body, snapshot: {} }), body => ({ ...body, fetchedAt: '2026-12-08T15:00:00Z' }), body => ({ ...body, characters: 999 })]) {
    const report = await auditArmory('https://example.test', { fetcher: fixture(change), now });
    assert.equal(report.checks.find(row => row.name === 'live_directory').passed, false);
  }
});
test('public responses containing private fields fail without recording their values', async () => {
  const report = await auditArmory('https://example.test', { fetcher: fixture(body => ({ ...body, password: 'never-record-this' })), now });
  assert.equal(report.apiAndEssentialAssetsPassed, false);
  assert.ok(!JSON.stringify(report).includes('never-record-this'));
});
test('missing assets, stale versions and invalid ranges fail independently of the character API', async () => {
  for (const corrupt of ['missing','pack','offset']) {
    const normal = fixture();
    const report = await auditArmory('https://example.test', { now, fetcher: async (url, options) => {
      const response = await normal(url, options);
      if (corrupt === 'missing' && url.pathname.endsWith('.pack')) return new Response(null,{status:404});
      if (corrupt === 'pack' && url.pathname.endsWith('.pack')) return new Response('bad version');
      if (corrupt === 'offset' && url.pathname.endsWith('/index.json')) {
        const index = await response.json();
        index['dbfilesclient/itemdisplayinfo.dbc'][1] = 50;
        return Response.json(index);
      }
      return response;
    }});
    assert.equal(report.checks.find(row => row.name === 'profile_es').passed, true);
    assert.equal(report.apiPassed, true);
    assert.equal(report.essentialAssetsPassed, false);
    assert.equal(report.apiAndEssentialAssetsPassed, false);
  }
});
