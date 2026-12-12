// Read-only production acceptance. Never loads credentials or saves response bodies.
import assert from 'node:assert/strict';

const essentialTables = ['itemdisplayinfo', 'chrraces', 'charsections', 'charhairgeosets', 'characterfacialhairstyles', 'creaturedisplayinfo', 'creaturemodeldata'];
const privateKeys = /^(?:account(?:_?id)?|email|password|salt|verifier|sessionkey|last_?ip|ip|username|token)$/i;
function publicOnly(value) {
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    assert.ok(!privateKeys.test(key), 'private_field_in_public_response');
    publicOnly(child);
  }
}
function liveData(body, now) {
  assert.ok(body && typeof body === 'object' && !Array.isArray(body), 'invalid_json_shape');
  assert.ok(!body.snapshot, 'snapshot_is_not_live_data');
  const age = now.getTime() - Date.parse(body.fetchedAt);
  assert.ok(Number.isFinite(age) && age >= -120000 && age <= 180000, 'missing_or_stale_timestamp');
  publicOnly(body);
}
function character(value) {
  assert.ok(value && value.source === 'new', 'wrong_character_source');
  assert.ok(Number.isInteger(value.id) && value.id > 0 && value.id <= 4294967295, 'invalid_character_id');
  assert.match(value.name, /^[\p{L}\p{M}]{2,12}$/u, 'invalid_character_name');
}
function listing(body, now) {
  liveData(body, now);
  for (const key of ['accounts', 'characters', 'matches', 'page', 'pageSize']) {
    assert.ok(Number.isSafeInteger(body[key]) && body[key] >= 0, 'invalid_listing_counts');
  }
  assert.equal(body.pageSize, 20, 'unexpected_page_size');
  assert.ok(Array.isArray(body.results) && body.results.length <= body.pageSize, 'invalid_results');
  body.results.forEach(character);
  assert.equal(new Set(body.results.map(row => row.id)).size, body.results.length, 'duplicate_characters');
  const demographics = body.demographics;
  for (const population of [demographics?.current, demographics?.community]) {
    assert.ok(population && Number.isSafeInteger(population.total), 'missing_demographics');
    for (const count of Object.values(population.factions)) assert.ok(Number.isSafeInteger(count) && count >= 0, 'invalid_faction_count');
    assert.equal(Object.values(population.factions).reduce((a, b) => a + b, 0), population.total, 'faction_total_mismatch');
    for (const key of ['races', 'classes']) {
      assert.ok(Array.isArray(population[key]), 'missing_distribution');
      assert.equal(population[key].reduce((sum, row) => sum + row.count, 0), population.total, 'distribution_total_mismatch');
    }
  }
  assert.equal(body.characters, demographics.community.total, 'headline_total_mismatch');
  assert.ok(demographics.current.total <= demographics.community.total, 'current_exceeds_community');
}
async function prefix(response, length) {
  assert.ok(response.body, 'missing_asset_body');
  const reader = response.body.getReader(), chunks = [];
  let size = 0;
  try {
    while (size < length) {
      const { done, value } = await reader.read();
      if (done) break;
      const part = value.subarray(0, length - size);
      chunks.push(part); size += part.length;
    }
  } finally { await reader.cancel(); }
  return Buffer.concat(chunks);
}

export async function auditArmory(base, { fetcher = fetch, now = new Date() } = {}) {
  const origin = new URL(base);
  assert.ok(!origin.username && !origin.password && !origin.search && !origin.hash && origin.pathname === '/', 'Use an origin without credentials or a path');
  assert.ok(origin.protocol === 'https:' || (origin.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)), 'HTTPS required outside loopback');
  const checks = [], warnings = [];
  async function check(name, path, status, validate, binary = false) {
    const result = { name, path, passed: false };
    let response;
    try {
      response = await fetcher(new URL(path, origin), { method: 'GET', signal: AbortSignal.timeout(20000), ...(binary ? { headers: { Range: 'bytes=0-19' } } : {}) });
      result.status = response.status;
      assert.ok((Array.isArray(status) ? status : [status]).includes(response.status), 'unexpected_http_status');
      const body = binary ? await prefix(response, 20) : await response.json();
      await validate(body);
      result.passed = true;
      return body;
    } catch (error) {
      // Only our fixed assertion messages are safe to report. No SQL, response body or exception text.
      result.issue = error instanceof assert.AssertionError ? error.message.split('\n')[0] : 'request_or_response_failed';
      return null;
    } finally {
      if (response?.body && !response.bodyUsed) await response.body.cancel();
      checks.push(result);
    }
  }
  const initial = await check('live_directory', '/api/armory?lang=es', 200, body => {
    listing(body, now);
    assert.equal(body.page, 1, 'wrong_page');
    assert.equal(body.matches, body.demographics.current.total, 'directory_total_mismatch');
    assert.ok(body.results.length > 0, 'no_character_available_for_acceptance');
  });
  await Promise.all([
    check('invalid_search_rejected', '/api/armory?search=%25', 400, body => assert.deepEqual(body, { code: 'invalid_request' }, 'invalid_error_contract')),
    check('invalid_id_rejected', '/api/armory/new/0', 400, body => assert.deepEqual(body, { code: 'invalid_request' }, 'invalid_error_contract')),
    check('historical_profile_hidden', '/api/armory/original/3', 404, body => assert.deepEqual(body, { code: 'not_found' }, 'invalid_error_contract')),
  ]);
  if (initial) {
    const sample = initial.results[0];
    await check('exact_search', `/api/armory?search=${encodeURIComponent(sample.name)}&lang=es`, 200, body => {
      listing(body, now);
      assert.equal(body.results[0]?.id, sample.id, 'searched_character_not_first');
    });
    if (initial.matches > initial.pageSize) await check('second_page', '/api/armory?page=2&lang=es', 200, body => {
      listing(body, now);
      assert.equal(body.page, 2, 'wrong_page');
      const firstIds = new Set(initial.results.map(row => row.id));
      assert.ok(body.results.length && body.results.every(row => !firstIds.has(row.id)), 'pagination_repeats_or_omits_results');
    });
    for (const lang of ['es', 'en', 'pt']) await check(`profile_${lang}`, `/api/armory/new/${sample.id}?lang=${lang}`, 200, body => {
      liveData(body, now); character(body.character);
      assert.equal(body.character.id, sample.id, 'wrong_profile');
      assert.ok(Array.isArray(body.equipment), 'missing_equipment');
      assert.equal(new Set(body.equipment.map(item => item.slot)).size, body.equipment.length, 'duplicate_equipment_slots');
      assert.ok(body.equipment.every(item => Number.isInteger(item.slot) && item.slot >= 0 && item.slot <= 18), 'non_equipped_inventory_exposed');
      if (lang === 'es') {
        if (!body.stats) warnings.push('sample_character_has_no_saved_stats');
        if (!body.appearance) warnings.push('sample_character_has_no_appearance');
        if (!Array.isArray(body.transmogs)) warnings.push('sample_transmog_feed_missing');
      }
    });
  } else {
    for (const name of ['exact_search', 'second_page', 'profile_es', 'profile_en', 'profile_pt']) checks.push({ name, passed: false, issue: 'blocked_by_directory_failure' });
  }
  for (let i = 0; i < essentialTables.length; i += 3) await Promise.all(essentialTables.slice(i, i + 3).map(name =>
    check(`asset_${name}`, `/api/armory/assets/dbfilesclient/${name}.dbc`, [200, 206], bytes => {
      assert.equal(bytes.length, 20, 'invalid_dbc_header');
      assert.equal(bytes.subarray(0, 4).toString(), 'WDBC', 'invalid_dbc_magic');
      assert.ok(bytes.readUInt32LE(4) > 0 && bytes.readUInt32LE(8) > 0 && bytes.readUInt32LE(12) > 0, 'empty_dbc_table');
    }, true)));
  const apiPassed = checks.filter(row => !row.name.startsWith('asset_')).every(row => row.passed);
  const essentialAssetsPassed = checks.filter(row => row.name.startsWith('asset_')).every(row => row.passed);
  return { checkedAt: now.toISOString(), target: origin.origin, readOnly: true, apiPassed, essentialAssetsPassed,
    apiAndEssentialAssetsPassed: apiPassed && essentialAssetsPassed,
    visual3dVerified: false, checks, warnings, limitations: ['Requires a browser check of actual models, textures, icons and equipment after the API passes.', 'A sampled character does not establish full client-asset coverage.'] };
}
