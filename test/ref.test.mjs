// Tests for /api/r (save) and /api/ref-report (lookup), job B5. Run against
// an in-memory fake of the Upstash calls used, the same way
// test/hit-handler.test.mjs tests the beacon.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  createRefHandler, createRefReportHandler, refFor, validateSave,
  DAILY_CAP, TEST_DAILY_CAP, TTL_SECONDS, refKey, dayKey, cappedKey,
} from '../api/_ref-shared.js';

function makeFakeRedis() {
  const kv = new Map(), hashes = new Map(), sets = new Map(), ttl = new Map(), log = [];
  const api = {
    kv, hashes, sets, ttl, log,
    async hexists(k, f) { log.push(['hexists', k]); return hashes.get(k)?.has(f) ? 1 : 0; },
    async scard(k) { log.push(['scard', k]); return sets.get(k)?.size || 0; },
    async smembers(k) { return [...(sets.get(k) || [])]; },
    async hgetall(k) {
      const h = hashes.get(k); if (!h) return null;
      // Upstash auto-deserialises JSON values; mimic that.
      return Object.fromEntries([...h].map(([f, v]) => [f, JSON.parse(v)]));
    },
    async mget(...keys) { return keys.map((k) => (kv.has(k) ? kv.get(k) : null)); },
    pipeline() {
      const ops = [];
      const p = {
        hsetnx(k, f, v) { ops.push(() => { if (!hashes.has(k)) hashes.set(k, new Map()); const h = hashes.get(k); if (h.has(f)) return 0; h.set(f, v); return 1; }); return p; },
        expire(k, s) { ops.push(() => { ttl.set(k, s); return 1; }); return p; },
        sadd(k, m) { ops.push(() => { if (!sets.has(k)) sets.set(k, new Set()); sets.get(k).add(m); return 1; }); return p; },
        incr(k) { ops.push(() => { kv.set(k, (Number(kv.get(k)) || 0) + 1); return kv.get(k); }); return p; },
        // Reads inside a pipeline. Upstash auto-deserialises, so an all-digit
        // set member such as "23456" comes back as a number: mimic that.
        smembers(k) { ops.push(() => [...(sets.get(k) || [])].map((m) => (/^\d+$/.test(m) ? Number(m) : m))); return p; },
        hgetall(k) { ops.push(() => { const h = hashes.get(k); return h ? Object.fromEntries([...h].map(([f, v]) => [f, JSON.parse(v)])) : null; }); return p; },
        scard(k) { ops.push(() => sets.get(k)?.size || 0); return p; },
        // HyperLogLog stand-in: an exact set is fine for counting in tests.
        pfadd(k, m) { ops.push(() => { if (!sets.has(k)) sets.set(k, new Set()); sets.get(k).add(m); return 1; }); return p; },
        pfcount(k) { ops.push(() => sets.get(k)?.size || 0); return p; },
        async exec() { log.push(['exec', ops.length]); return ops.map((f) => f()); },
      };
      return p;
    },
  };
  return api;
}

function makeRes() {
  return {
    statusCode: undefined, body: undefined, headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
    end() { return this; },
  };
}

const NOW = new Date('2026-12-06T02:30:00Z'); // 10:30 WITA, 6 Dec
const now = () => NOW;
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';

function body(over = {}) {
  const c = over.c ?? 'TEST-REF-CHECK';
  const k = over.k ?? 'gclid';
  return { r: refFor(k, c), k, c, ids: { [k]: c }, p: '/nail-salon-kerobokan', l: 'en', t: 0, a: '2026-12-06T02:29:58.123Z', n: 1, ...over };
}
async function save(redis, b, { ua = UA, raw, method = 'POST' } = {}) {
  const res = makeRes();
  await createRefHandler(redis, now)({ method, headers: { 'user-agent': ua, 'x-forwarded-for': '203.0.113.9', 'x-vercel-ip-country': 'AU' }, body: raw ?? JSON.stringify(b) }, res);
  return res;
}

const AD = { c: '111', g: '222', k: 'test keyword' };
const storedRecord = (redis) => JSON.parse([...redis.hashes.values()][0].get('gclid:TEST-REF-CHECK'));

describe('/api/r save', () => {
  test('ad arrival record is saved with the agreed fields only, 100-day TTL', async () => {
    const redis = makeFakeRedis();
    const res = await save(redis, body());
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, { ok: 1 });
    const r = refFor('gclid', 'TEST-REF-CHECK');
    const stored = JSON.parse(redis.hashes.get(refKey(r)).get('gclid:TEST-REF-CHECK'));
    assert.deepEqual(Object.keys(stored).sort(), ['a', 'bot', 'c', 'ids', 'k', 'l', 'n', 'p', 'r', 's', 't']);
    assert.equal(stored.c, 'TEST-REF-CHECK');
    assert.equal(stored.s, NOW.toISOString());
    assert.equal(stored.bot, 0);
    assert.ok(redis.sets.get(dayKey('2026-12-06', false)).has(r));
    assert.equal(redis.ttl.get(refKey(r)), TTL_SECONDS);
    assert.ok(TTL_SECONDS >= 90 * 86400);
  });

  test('no IP, user agent or country stored anywhere', async () => {
    for (const over of [{}, { ad: AD }]) {
      const redis = makeFakeRedis();
      assert.equal((await save(redis, body(over))).statusCode, 200);
      const everything = JSON.stringify([...redis.hashes].map(([k, h]) => [k, [...h]])) + JSON.stringify([...redis.sets].map(([k, s]) => [k, [...s]]));
      for (const bad of ['203.0.113.9', 'iPhone', 'Mozilla', '"AU"']) assert.ok(!everything.includes(bad), bad);
    }
  });

  test('bcn=test record is flagged and kept in the test day set', async () => {
    const redis = makeFakeRedis();
    await save(redis, body({ t: 1 }));
    const r = refFor('gclid', 'TEST-REF-CHECK');
    assert.equal(JSON.parse(redis.hashes.get(refKey(r)).get('gclid:TEST-REF-CHECK')).t, 1);
    assert.ok(redis.sets.get(dayKey('2026-12-06', true)).has(r));
    assert.ok(!redis.sets.has(dayKey('2026-12-06', false)));
  });

  test('bot user agent is saved with bot:1', async () => {
    const redis = makeFakeRedis();
    await save(redis, body(), { ua: 'curl/8.5.0' });
    const r = refFor('gclid', 'TEST-REF-CHECK');
    assert.equal(JSON.parse(redis.hashes.get(refKey(r)).get('gclid:TEST-REF-CHECK')).bot, 1);
  });

  test('a retry of a saved record is idempotent', async () => {
    const redis = makeFakeRedis();
    await save(redis, body());
    const res = await save(redis, body({ n: 2 }));
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, { ok: 1, dup: 1 });
    assert.equal(JSON.parse([...redis.hashes.values()][0].get('gclid:TEST-REF-CHECK')).n, 1);
  });

  test('two click IDs sharing a ref are both kept', async () => {
    // Find two click IDs with the same ref.
    const seen = new Map(); let pair;
    for (let i = 0; !pair; i++) { const c = 'C' + i, r = refFor('gclid', c); if (seen.has(r)) pair = [seen.get(r), c]; else seen.set(r, c); }
    const redis = makeFakeRedis();
    await save(redis, body({ c: pair[0] }));
    await save(redis, body({ c: pair[1] }));
    assert.equal(redis.hashes.get(refKey(refFor('gclid', pair[0]))).size, 2);
  });

  test('daily cap: non-test saves refused at 2,000 and counted once per click; tests not capped', async () => {
    const redis = makeFakeRedis();
    redis.sets.set(dayKey('2026-12-06', false), new Set(Array.from({ length: DAILY_CAP }, (_, i) => 'X' + i)));
    const res = await save(redis, body());
    assert.equal(res.statusCode, 503);
    await save(redis, body({ n: 2 })); // the page retries: still one refused click
    assert.equal(redis.sets.get(cappedKey('2026-12-06')).size, 1);
    assert.equal(redis.hashes.size, 0);
    const resT = await save(redis, body({ t: 1 }));
    assert.equal(resT.statusCode, 200);
  });

  test('test records have their own cap of 200 a day, counted once per click under their own key', async () => {
    const redis = makeFakeRedis();
    redis.sets.set(dayKey('2026-12-06', true), new Set(Array.from({ length: TEST_DAILY_CAP }, (_, i) => 'T' + i)));
    const res = await save(redis, body({ t: 1 }));
    assert.equal(res.statusCode, 503);
    await save(redis, body({ t: 1, n: 2 }));
    assert.equal(redis.sets.get(cappedKey('2026-12-06', true)).size, 1);
    assert.ok(!redis.sets.has(cappedKey('2026-12-06', false)));
    assert.equal(redis.hashes.size, 0);
    assert.equal((await save(redis, body({ c: 'REALCLICK' }))).statusCode, 200); // real records unaffected
    assert.equal(TEST_DAILY_CAP, 200);
  });

  test('rejects malformed, oversized and unexpected input (400), nothing written', async () => {
    const redis = makeFakeRedis();
    const bad = [
      { raw: '' }, { raw: 'not json' }, { raw: '[]' }, { raw: 'x'.repeat(4097) }, { raw: 42 }, { raw: { ...body() } },
      { b: body({ extra: 1 }) },
      { b: body({ k: 'fbclid' }) },
      { b: { ...body(), r: 'AAAAA' } },
      { b: { ...body(), r: refFor('gclid', 'TEST-REF-CHECK').toLowerCase() } },
      { b: body({ c: 'a b' }) },
      { b: body({ c: 'x'.repeat(513) }) },
      { b: body({ c: '<script>' }) },
      { b: { ...body(), ids: { gclid: 'OTHER' } } },
      { b: { ...body({ k: 'gbraid', c: 'GB1' }), ids: { gclid: 'G1', gbraid: 'GB1' } } },
      { b: body({ p: 'nail-salon' }) },
      { b: body({ p: '/' + 'x'.repeat(200) }) },
      { b: body({ l: 'fr' }) },
      { b: body({ t: 2 }) },
      { b: body({ t: '1' }) },
      { b: body({ a: 'yesterday' }) },
      { b: body({ n: 0 }) },
      { b: body({ n: 6 }) },
      { b: body({ n: 1.5 }) },
    ];
    for (const x of bad) {
      const res = await save(redis, x.b, { raw: x.raw });
      assert.equal(res.statusCode, 400, JSON.stringify(x).slice(0, 80));
    }
    assert.equal(redis.hashes.size, 0);
    assert.equal(redis.log.length, 0);
  });

  test('a real record with three 512-character click IDs fits the body limit', async () => {
    const redis = makeFakeRedis();
    const g = 'g'.repeat(512), b = 'b'.repeat(512), w = 'w'.repeat(512);
    const res = await save(redis, { ...body({ c: g }), ids: { gclid: g, gbraid: b, wbraid: w } });
    assert.equal(res.statusCode, 200);
  });

  test('three 512-character click IDs plus full-length ad fields fit the body limit', async () => {
    const redis = makeFakeRedis();
    const g = 'g'.repeat(512), b = 'b'.repeat(512), w = 'w'.repeat(512);
    const ad = { c: '1'.repeat(20), g: '2'.repeat(20), k: 'k'.repeat(80) };
    const res = await save(redis, { ...body({ c: g, p: '/' + 'x'.repeat(199) }), ids: { gclid: g, gbraid: b, wbraid: w }, ad });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(JSON.parse([...redis.hashes.values()][0].get('gclid:' + g)).ad, ad);
  });

  test('ad fields: all three, or any one, are stored as sent', async () => {
    for (const ad of [AD, { c: '111' }, { g: '222' }, { k: 'test keyword' }]) {
      const redis = makeFakeRedis();
      assert.equal((await save(redis, body({ ad }))).statusCode, 200);
      const { ad: storedAd, ...rest } = storedRecord(redis);
      assert.deepEqual(storedAd, ad);
      const plain = makeFakeRedis();
      await save(plain, body());
      assert.deepEqual(rest, storedRecord(plain)); // nothing else changes
    }
  });

  test('no ad fields: stored keys exactly as before', async () => {
    const redis = makeFakeRedis();
    assert.equal((await save(redis, body())).statusCode, 200);
    assert.deepEqual(Object.keys(storedRecord(redis)), ['r', 'k', 'c', 'ids', 'p', 'l', 't', 'a', 'n', 'bot', 's']);
  });

  test('malformed ad fields are rejected with "bad ad fields", nothing written', async () => {
    const redis = makeFakeRedis();
    const bad = [
      ['111'], 'c=111', {}, null, 1,
      { ...AD, x: '1' },
      { c: '12a' }, { c: 111 }, { c: '' },
      { g: '2'.repeat(21) },
      { k: 'k'.repeat(81) }, { k: 'Nail salon' }, { k: 'nail <b' }, { k: 'nail  salon' },
      { k: ' nail' }, { k: 'nail ' }, { k: ' ' }, { k: '' }, { k: 'nail\n' }, { k: ['nail'] }, { k: null },
      { ...AD, c: '12a' }, // one bad field refuses the whole record
    ];
    for (const ad of bad) {
      const res = await save(redis, body({ ad }));
      assert.equal(res.statusCode, 400, JSON.stringify(ad));
      assert.deepEqual(res.body, { ok: 0, error: 'bad ad fields' }, JSON.stringify(ad));
    }
    assert.equal(redis.hashes.size, 0);
    assert.equal(redis.sets.size, 0);
    assert.equal(redis.log.length, 0);
  });

  test('a Buffer body (text/plain read as bytes) is accepted', async () => {
    const redis = makeFakeRedis();
    const res = await save(redis, null, { raw: Buffer.from(JSON.stringify(body())) });
    assert.equal(res.statusCode, 200);
  });

  test('implausible visitor clock: record saved, arrival time dropped', async () => {
    for (const a of ['2099-12-31T23:59:59Z', '2020-01-01T00:00:00Z']) {
      const redis = makeFakeRedis();
      assert.equal((await save(redis, body({ a }))).statusCode, 200);
      const stored = JSON.parse([...redis.hashes.values()][0].get('gclid:TEST-REF-CHECK'));
      assert.equal(stored.a, null);
      assert.equal(stored.s, NOW.toISOString());
    }
  });

  test('a rejected save logs its well-formed ref, never the click ID', async () => {
    const lines = [], orig = console.log;
    console.log = (x) => lines.push(String(x));
    try { await save(makeFakeRedis(), body({ l: 'fr' })); } finally { console.log = orig; }
    const r = refFor('gclid', 'TEST-REF-CHECK');
    assert.ok(lines.some((l) => l.includes(`"r":"${r}"`) && l.includes('"invalid"')));
    assert.ok(!lines.some((l) => l.includes('TEST-REF-CHECK')));
  });

  test('unknown landing path is bucketed to /other by the beacon allow-list', () => {
    assert.equal(validateSave(body({ p: '/wp-admin' })).rec.p, '/other');
    assert.equal(validateSave(body({ p: '/Services/' })).rec.p, '/services');
  });

  test('GET is refused (405)', async () => {
    const res = await save(makeFakeRedis(), body(), { method: 'GET' });
    assert.equal(res.statusCode, 405);
  });

  test('storage error returns 503 so the page retries', async () => {
    const redis = makeFakeRedis();
    redis.hexists = async () => { throw new Error('down'); };
    const res = await save(redis, body());
    assert.equal(res.statusCode, 503);
  });
});

describe('/api/ref-report lookup', () => {
  const SECRET = 'test-secret-value';
  async function lookup(redis, query, auth = `Bearer ${SECRET}`) {
    const res = makeRes();
    await createRefReportHandler(redis, SECRET, now)({ query, headers: auth ? { authorization: auth } : {} }, res);
    return res;
  }

  test('needs the secret: missing, wrong or in the address -> 404', async () => {
    const redis = makeFakeRedis();
    assert.equal((await lookup(redis, { days: '7' }, null)).statusCode, 404);
    assert.equal((await lookup(redis, { days: '7' }, 'Bearer nope')).statusCode, 404);
    assert.equal((await lookup(redis, { days: '7', secret: SECRET }, null)).statusCode, 404);
    const res = makeRes();
    await createRefReportHandler(redis, '', now)({ query: {}, headers: { authorization: 'Bearer ' } }, res);
    assert.equal(res.statusCode, 404);
  });

  test('days report lists records, tests excluded unless tests=1, capped counts shown', async () => {
    const redis = makeFakeRedis();
    await save(redis, body({ c: 'REALCLICK1' }));
    await save(redis, body({ c: 'TEST-REF-CHECK', t: 1 }));
    redis.sets.set(cappedKey('2026-12-06'), new Set(['gclid:a', 'gclid:b', 'gclid:c']));
    const res = await lookup(redis, { days: '7' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.count, 1);
    assert.equal(res.body.records[0].clickId, 'REALCLICK1');
    assert.deepEqual(Object.keys(res.body.records[0]).sort(),
      ['adGroupId', 'allClickIds', 'arrivedUtc', 'attempt', 'bot', 'campaignId', 'clickId', 'keyword', 'landingPath', 'lang', 'ref', 'savedUtc', 'savedWitaDate', 'test', 'type']);
    assert.deepEqual(res.body.cappedByDay, { '2026-12-06': 3 });
    assert.deepEqual(res.body.cappedTestByDay, {});
    redis.sets.set(cappedKey('2026-12-06', true), new Set(['gclid:t1', 'gclid:t2']));
    assert.deepEqual((await lookup(redis, { days: '7' })).body.cappedTestByDay, { '2026-12-06': 2 });
    const withTests = await lookup(redis, { days: '7', tests: '1' });
    assert.equal(withTests.body.count, 2);
    assert.ok(withTests.body.records.some((r) => r.test === 1 && r.clickId === 'TEST-REF-CHECK'));
  });

  test('ref lookup upper-cases its input and returns every record for it', async () => {
    const redis = makeFakeRedis();
    await save(redis, body({ t: 1 }));
    const r = refFor('gclid', 'TEST-REF-CHECK');
    const res = await lookup(redis, { ref: ` ${r.toLowerCase()} ` });
    assert.equal(res.body.ref, r);
    assert.equal(res.body.found, true);
    assert.equal(res.body.records[0].clickId, 'TEST-REF-CHECK');
    assert.equal(res.body.records[0].test, 1);
  });

  test('lookup and days report show campaign, ad group and keyword, null when absent', async () => {
    const redis = makeFakeRedis();
    await save(redis, body({ c: 'ALLTHREE', ad: AD }));
    await save(redis, body({ c: 'ONLYGROUP', ad: { g: '222' } }));
    await save(redis, body({ c: 'NOAD' }));
    const want = { ALLTHREE: ['111', '222', 'test keyword'], ONLYGROUP: [null, '222', null], NOAD: [null, null, null] };
    const shown = (r) => [r.campaignId, r.adGroupId, r.keyword];
    const report = (await lookup(redis, { days: '7' })).body.records;
    assert.equal(report.length, 3);
    for (const [c, fields] of Object.entries(want)) {
      assert.deepEqual(shown(report.find((r) => r.clickId === c)), fields);
      assert.deepEqual(shown((await lookup(redis, { ref: refFor('gclid', c) })).body.records[0]), fields);
    }
  });

  test('a ref that was never saved is reported as not found', async () => {
    const res = await lookup(makeFakeRedis(), { ref: '23456' });
    assert.equal(res.body.found, false);
    assert.equal(res.body.validFormat, true);
    const bad = await lookup(makeFakeRedis(), { ref: 'k7q2o' });
    assert.equal(bad.body.found, false);
    assert.equal(bad.body.validFormat, false);
  });

  test('days report is pipelined: a few round trips for many references, all-digit refs handled', async () => {
    const redis = makeFakeRedis();
    for (let i = 0; i < 450; i++) await save(redis, body({ c: 'BULK' + i }));
    const digitRef = '23456';
    redis.hashes.set(refKey(digitRef), new Map([['gclid:X', JSON.stringify({ r: digitRef, k: 'gclid', c: 'X', ids: { gclid: 'X' }, p: '/', l: 'en', t: 0, a: null, n: 1, bot: 0, s: NOW.toISOString() })]]));
    redis.sets.get(dayKey('2026-12-06', false)).add(digitRef);
    let calls = 0;
    const counting = { ...redis, pipeline() { calls++; return redis.pipeline(); }, async hgetall() { throw new Error('not pipelined'); }, async smembers() { throw new Error('not pipelined'); } };
    const res = await lookup(counting, { days: '90' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.count, 451);
    assert.ok(res.body.records.some((x) => x.ref === digitRef));
    assert.ok(calls <= 5, `pipelines used: ${calls}`);
  });

  test('days is clamped to 1..100 and records older than the window are left out', async () => {
    const redis = makeFakeRedis();
    await save(redis, body({ c: 'OLDCLICK' }));
    const r = refFor('gclid', 'OLDCLICK');
    const h = redis.hashes.get(refKey(r));
    const rec = JSON.parse(h.get('gclid:OLDCLICK')); rec.s = '2026-11-01T00:00:00.000Z'; h.set('gclid:OLDCLICK', JSON.stringify(rec));
    const res = await lookup(redis, { days: '3' });
    assert.equal(res.body.count, 0);
    assert.equal((await lookup(redis, { days: '500' })).body.days, 100);
    assert.equal((await lookup(redis, { days: 'x' })).body.days, 7);
  });
});
