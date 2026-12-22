// Tests for the inline "wa-opener v2" block (job B5). The block is read from
// the real HTML files and run in node:vm with a fake page: location,
// document (links, referrer, lang), sessionStorage, fetch, setTimeout and
// window.addEventListener. The v1 block (test/fixtures/wa-opener-v1.txt,
// copied from main at 1732db8) is run the same way to prove that everything
// other than the ad reference reads exactly as before.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { refFor, validateSave, ALPHABET, REF_RE } from '../api/_ref-shared.js';

const ROOT = new URL('..', import.meta.url).pathname;

function htmlFiles(dir = ROOT) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.') || name === 'test' || name === 'scripts') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...htmlFiles(p));
    else if (name.endsWith('.html')) out.push(relative(ROOT, p));
  }
  return out.sort();
}

function scriptOf(block) {
  const m = block.match(/<script>([\s\S]*?)<\/script>/);
  return m[1];
}
function blockOf(html, version) {
  const s = html.indexOf(`<!-- wa-opener ${version}`);
  if (s < 0) return null;
  return html.slice(s, html.indexOf('</script>', s) + 9);
}

const V2_FILES = htmlFiles().filter((f) => readFileSync(join(ROOT, f), 'utf8').includes('<!-- wa-opener v2'));
const V2 = scriptOf(blockOf(readFileSync(join(ROOT, 'index.html'), 'utf8'), 'v2'));
const V1 = scriptOf(readFileSync(join(ROOT, 'test/fixtures/wa-opener-v1.txt'), 'utf8'));

const WA = 'https://wa.me/6285121950351?text=';
const EN_LINES = ["Hi Lollygagss Studio, I'd like to book a nail appointment.", 'Hi Lollygagss Studio, I have a question.'];
const ID_LINES = ['Halo Lollygagss Studio, saya mau booking perawatan kuku.', 'Halo Lollygagss Studio, saya mau tanya jadwal untuk perawatan kuku.'];
const hrefFor = (line) => WA + encodeURIComponent(line).replace(/'/g, '%27');
const textOf = (href) => new URL(href).searchParams.get('text');

function makeStorage({ blocked = false } = {}) {
  const data = new Map();
  return {
    data,
    getItem(k) { if (blocked) throw new Error('blocked'); return data.has(k) ? data.get(k) : null; },
    setItem(k, v) { if (blocked) throw new Error('blocked'); data.set(k, String(v)); },
  };
}

// fetchPlan: array of statuses (or 'network') consumed in order; default 200.
function makeBrowser({ storage = makeStorage(), fetchPlan = [], noFetch = false } = {}) {
  return { storage, fetchPlan, noFetch, calls: [], timers: [], listeners: {} };
}

async function runPage(browser, { script = V2, search = '', path = '/nail-salon-kerobokan', lang = 'en', referrer = '', lines = EN_LINES, ctxOver = {}, order = null } = {}) {
  const links = lines.map((l) => {
    let h = hrefFor(l);
    return { get href() { return h; }, set href(v) { if (order) order.push('assign'); h = v; } };
  });
  const ctx = {
    location: { search, pathname: path },
    document: {
      referrer,
      documentElement: { lang },
      querySelectorAll: (sel) => (sel === 'a[href^="https://wa.me/"]' ? links : []),
    },
    sessionStorage: browser.storage,
    window: { addEventListener: (type, fn) => { (browser.listeners[type] ||= []).push(fn); } },
    setTimeout: (fn, ms) => { browser.timers.push({ fn, ms }); },
    URL, URLSearchParams, JSON, Math, Date, encodeURIComponent, Promise,
    ...ctxOver,
  };
  if (!browser.noFetch) {
    ctx.fetch = (url, opts) => {
      browser.calls.push({ url, opts, body: JSON.parse(opts.body) });
      if (order) order.push('fetch');
      const step = browser.fetchPlan.length ? browser.fetchPlan.shift() : 200;
      if (step === 'network') return Promise.reject(new Error('offline'));
      if (step === 'hang') return new Promise(() => {});
      return Promise.resolve({ ok: step >= 200 && step < 300, status: step });
    };
  }
  vm.runInNewContext(script, ctx);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  return links.map((l) => textOf(l.href));
}

async function settle() { await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r)); }
const state = (b) => JSON.parse(b.storage.data.get('lg_wa_ref'));

const AD_QUERY = '&lgc=111&lgg=222&lgk=test+keyword';

describe('wa-opener v2: the block itself', () => {
  test('identical block in all 23 pages that carry it, none still on v1', () => {
    assert.equal(V2_FILES.length, 23);
    const blocks = new Set(V2_FILES.map((f) => blockOf(readFileSync(join(ROOT, f), 'utf8'), 'v2')));
    assert.equal(blocks.size, 1);
    for (const f of htmlFiles()) assert.ok(!readFileSync(join(ROOT, f), 'utf8').includes('<!-- wa-opener v1'), f);
  });

  test('no click listener added (D1)', () => {
    assert.ok(!/addEventListener\(\s*['"]click/.test(V2));
    assert.ok(!/onclick/.test(V2));
  });

  test('page and server work out the same ref from a click ID', async () => {
    for (const [k, c] of [['gclid', 'TEST-REF-CHECK'], ['gclid', 'Cj0KCQiA_abc-123'], ['gbraid', '0AAAAAxyz'], ['wbraid', 'CjkKCQ_zz']]) {
      const b = makeBrowser();
      await runPage(b, { search: `?${k}=${c}` });
      assert.equal(state(b).cur.r, refFor(k, c));
    }
  });

  test('hash parity on 20,000 random click IDs', () => {
    const page = new vm.Script(V2.slice(V2.indexOf('function h53'), V2.indexOf('function load')) + ';mkRef', {});
    const ctxRefs = vm.createContext({ Math, ABC: ALPHABET });
    vm.runInContext('var ABC = "' + ALPHABET + '";', ctxRefs);
    const mkRef = page.runInContext(ctxRefs);
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
    for (let i = 0; i < 20000; i++) {
      let c = ''; const len = 1 + Math.floor(Math.random() * 120);
      for (let j = 0; j < len; j++) c += chars[Math.floor(Math.random() * chars.length)];
      const k = ['gclid', 'gbraid', 'wbraid'][i % 3];
      assert.equal(mkRef(k + ':' + c), refFor(k, c), c);
    }
  });

  test('links are rewritten before the save is sent', async () => {
    const order = [];
    await runPage(makeBrowser(), { search: '?gclid=TEST-REF-CHECK', order });
    assert.deepEqual(order, ['assign', 'assign', 'fetch']);
  });

  test('refs use only the agreed alphabet (no 0 O 1 I L, vowels, S Z B G)', () => {
    assert.equal(ALPHABET, '23456789CDFHJKMNPQRTVWX');
    for (const ch of '0O1ILAEUYSZBG') assert.ok(!ALPHABET.includes(ch), ch);
    for (let i = 0; i < 2000; i++) assert.match(refFor('gclid', 'id' + i), REF_RE);
  });
});

describe('wa-opener v2: ad arrivals', () => {
  test('ad arrival creates a ref, shows it in English, saves the record', async () => {
    const b = makeBrowser();
    const texts = await runPage(b, { search: '?gclid=TEST-REF-CHECK' });
    const r = refFor('gclid', 'TEST-REF-CHECK');
    assert.deepEqual(texts, [
      `Hi Lollygagss Studio, I saw your ad and I'd like to book a nail appointment. My code is ${r}.`,
      `Hi Lollygagss Studio, I saw your ad and I have a question. My code is ${r}.`,
    ]);
    assert.equal(b.calls.length, 1);
    const { url, opts, body } = b.calls[0];
    assert.equal(url, '/api/r');
    assert.equal(opts.method, 'POST');
    assert.equal(opts.keepalive, true);
    assert.deepEqual(Object.keys(body).sort(), ['a', 'c', 'ids', 'k', 'l', 'n', 'p', 'r', 't']);
    assert.equal(body.r, r);
    assert.equal(body.c, 'TEST-REF-CHECK');
    assert.equal(body.k, 'gclid');
    assert.equal(body.p, '/nail-salon-kerobokan');
    assert.equal(body.l, 'en');
    assert.equal(body.t, 0);
    assert.equal(body.n, 1);
    assert.equal(state(b).cur.ok, 1);
  });

  test('Indonesian page: "saya lihat iklannya dan … Kode saya XXXXX."', async () => {
    const b = makeBrowser();
    const texts = await runPage(b, { search: '?gclid=TEST-REF-CHECK', path: '/id/salon-kuku-kerobokan', lang: 'id', lines: ID_LINES });
    const r = refFor('gclid', 'TEST-REF-CHECK');
    assert.deepEqual(texts, [
      `Halo Lollygagss Studio, saya lihat iklannya dan mau booking perawatan kuku. Kode saya ${r}.`,
      `Halo Lollygagss Studio, saya lihat iklannya dan mau tanya jadwal untuk perawatan kuku. Kode saya ${r}.`,
    ]);
    assert.equal(b.calls[0].body.l, 'id');
  });

  test('ref survives a second page; a saved record is not sent again', async () => {
    const b = makeBrowser();
    await runPage(b, { search: '?gclid=TEST-REF-CHECK' });
    const texts = await runPage(b, { search: '', path: '/services' });
    assert.match(texts[0], new RegExp(`^Hi Lollygagss Studio, I saw your ad and .* My code is ${refFor('gclid', 'TEST-REF-CHECK')}\\.$`));
    assert.equal(b.calls.length, 1);
  });

  test('click ID kept exactly as received (URL-decoded once by URLSearchParams)', async () => {
    const b = makeBrowser();
    await runPage(b, { search: '?utm_source=x&gclid=Cj0KCQiA-AbC_123&utm_medium=cpc' });
    assert.equal(b.calls[0].body.c, 'Cj0KCQiA-AbC_123');
  });

  test('bcn=test arrival is flagged t=1 (same regex as the beacon)', async () => {
    const b = makeBrowser();
    await runPage(b, { search: '?gclid=TEST-REF-CHECK&bcn=test' });
    assert.equal(b.calls[0].body.t, 1);
    const b2 = makeBrowser();
    await runPage(b2, { search: '?gclid=TEST-REF-CHECK&bcn=testing' });
    assert.equal(b2.calls[0].body.t, 0);
  });

  test('precedence gclid > gbraid > wbraid, all IDs kept', async () => {
    const b = makeBrowser();
    await runPage(b, { search: '?wbraid=WWW111&gbraid=GGG222&gclid=CCC333' });
    assert.equal(b.calls[0].body.k, 'gclid');
    assert.deepEqual(b.calls[0].body.ids, { gclid: 'CCC333', gbraid: 'GGG222', wbraid: 'WWW111' });
    const b2 = makeBrowser();
    await runPage(b2, { search: '?wbraid=WWW111&gbraid=GGG222' });
    assert.equal(b2.calls[0].body.k, 'gbraid');
  });

  test('reloading the landing page keeps the same ref and does not resend', async () => {
    const b = makeBrowser();
    await runPage(b, { search: '?gclid=TEST-REF-CHECK' });
    await runPage(b, { search: '?gclid=TEST-REF-CHECK' });
    assert.equal(b.calls.length, 1);
  });

  test('second ad click: new ref, the first unsaved record stays queued', async () => {
    const b = makeBrowser({ fetchPlan: [503, 503, 503] });
    await runPage(b, { search: '?gclid=FIRSTCLICK' });
    const texts = await runPage(b, { search: '?gclid=SECONDCLICK' });
    assert.match(texts[0], new RegExp(`My code is ${refFor('gclid', 'SECONDCLICK')}\\.$`));
    const s = state(b);
    assert.equal(s.cur.c, 'SECONDCLICK');
    assert.equal(s.pend.length, 1);
    assert.equal(s.pend[0].c, 'FIRSTCLICK');
    const sent = b.calls.map((x) => x.body.c);
    assert.ok(sent.includes('FIRSTCLICK') && sent.includes('SECONDCLICK'));
  });
});

// Values that are already tidy (lower case, single spaces, no space at either
// end), so the page sends them unchanged and both sides must agree on each.
const AD_SAMPLES = [
  { key: 'c', value: '1', ok: true },
  { key: 'c', value: '21987654321', ok: true },
  { key: 'c', value: '9'.repeat(20), ok: true },
  { key: 'c', value: '9'.repeat(21), ok: false },
  { key: 'c', value: '12a', ok: false },
  { key: 'c', value: '-5', ok: false },
  { key: 'g', value: '0123456789', ok: true },
  { key: 'g', value: '1.5', ok: false },
  { key: 'g', value: '{adgroupid}', ok: false },
  { key: 'k', value: 'nail salon kerobokan', ok: true },
  { key: 'k', value: "men's mani & pedi", ok: true },
  { key: 'k', value: '+biab +nails st. 24_7 walk-in', ok: true },
  { key: 'k', value: 'k'.repeat(80), ok: true },
  { key: 'k', value: 'k'.repeat(81), ok: false },
  { key: 'k', value: '[nail salon]', ok: false },
  { key: 'k', value: '"nail salon"', ok: false },
  { key: 'k', value: 'nails, lashes', ok: false },
  { key: 'k', value: 'caf\u00e9 nails', ok: false },
  { key: 'k', value: '<script>', ok: false },
  { key: 'k', value: '', ok: false },
];
const PARAM = { c: 'lgc', g: 'lgg', k: 'lgk' };

describe('wa-opener v2: campaign, ad group and keyword (lgc, lgg, lgk)', () => {
  const adArrival = async (query, opts = {}, b = makeBrowser()) => {
    const texts = await runPage(b, { search: '?gclid=TEST-REF-CHECK' + query, ...opts });
    assert.equal(b.calls.length, 1, query);
    return { b, texts, body: b.calls[0].body, raw: b.calls[0].opts.body };
  };

  test('all three are posted and kept in the stored record', async () => {
    const { b, body } = await adArrival(AD_QUERY);
    assert.deepEqual(body.ad, { c: '111', g: '222', k: 'test keyword' });
    assert.deepEqual(state(b).cur.ad, body.ad);
    assert.equal(validateSave(body).ok, true);
  });

  test('keyword is lower-cased and its spaces tidied', async () => {
    assert.deepEqual((await adArrival('&lgk=Nail+Salon%20Kerobokan')).body.ad, { k: 'nail salon kerobokan' });
    assert.deepEqual((await adArrival('&lgk=+%09Nail++%C2%A0Salon%0A')).body.ad, { k: 'nail salon' });
  });

  test('a bad campaign ID is left out, the other two are kept', async () => {
    assert.deepEqual((await adArrival('&lgc=12a&lgg=222&lgk=biab')).body.ad, { g: '222', k: 'biab' });
  });

  test('no parameters, or none that pass: no ad key and the body exactly as before', async () => {
    for (const query of ['', '&lgc=&lgg=&lgk=', '&lgc={campaignid}&lgg=x&lgk=%3Cb%3E', '&lgk=%E0%A4%A']) {
      const { b, body, raw } = await adArrival(query);
      assert.ok(!('ad' in body), query);
      assert.ok(!('ad' in state(b).cur), query);
      const { r, k, c, ids, p, l, t, a, n } = body;
      assert.equal(raw, JSON.stringify({ r, k, c, ids, p, l, t, a, n }), query);
      assert.equal(r, refFor('gclid', 'TEST-REF-CHECK'));
    }
  });

  test('the opening line is the same with and without the parameters, good or bad', async () => {
    for (const [lang, lines] of [['en', EN_LINES], ['id', ID_LINES]]) {
      const plain = (await adArrival('', { lang, lines })).texts;
      for (const query of [AD_QUERY, '&lgc=12a&lgg=%3Cx&lgk=' + 'k'.repeat(500)]) {
        assert.deepEqual((await adArrival(query, { lang, lines })).texts, plain, query);
      }
    }
  });

  test('a non-ad visitor with the parameters: same line, nothing sent', async () => {
    const b = makeBrowser();
    assert.deepEqual(await runPage(b, { search: '?utm_source=ig' + AD_QUERY }), await runPage(makeBrowser(), { search: '?utm_source=ig' }));
    assert.equal(b.calls.length, 0);
  });

  test('a record that failed to save is retried on the next page with the same ad', async () => {
    const b = makeBrowser({ fetchPlan: [503] });
    await runPage(b, { search: '?gclid=TEST-REF-CHECK' + AD_QUERY });
    await runPage(b, { path: '/services' });
    assert.equal(b.calls.length, 2);
    assert.equal(b.calls[1].body.n, 2);
    assert.deepEqual(b.calls[1].body.ad, { c: '111', g: '222', k: 'test keyword' });
  });

  test('an unsaved earlier click keeps its own ad when a second ad click arrives', async () => {
    const b = makeBrowser({ fetchPlan: [503] });
    await runPage(b, { search: '?gclid=FIRSTCLICK' + AD_QUERY });
    await runPage(b, { search: '?gclid=SECONDCLICK&lgc=999' });
    const last = (c) => b.calls.map((x) => x.body).filter((x) => x.c === c).at(-1);
    assert.deepEqual(last('FIRSTCLICK').ad, { c: '111', g: '222', k: 'test keyword' });
    assert.deepEqual(last('SECONDCLICK').ad, { c: '999' });
  });

  test('the same click ID again keeps the stored record and does not resend', async () => {
    const { b } = await adArrival(AD_QUERY);
    await runPage(b, { search: '?gclid=TEST-REF-CHECK&lgc=999' });
    assert.equal(b.calls.length, 1);
    assert.deepEqual(state(b).cur.ad, { c: '111', g: '222', k: 'test keyword' });
  });

  test('page and server accept and refuse the same 20 sample values', async () => {
    assert.equal(AD_SAMPLES.length, 20);
    const { body: base } = await adArrival('');
    for (const { key, value, ok } of AD_SAMPLES) {
      const { body } = await adArrival(`&${PARAM[key]}=${encodeURIComponent(value)}`);
      assert.deepEqual(body.ad, ok ? { [key]: value } : undefined, `page: ${key} ${value}`);
      assert.equal(validateSave({ ...base, ad: { [key]: value } }).ok, ok, `server: ${key} ${value}`);
    }
  });

  test('whatever the page sends from untidy input is accepted by the server', async () => {
    const untidy = [
      ['Nail  Salon', 'nail salon'], ['  BIAB Nails ', 'biab nails'], ['Lash\tExtensions\nBali', 'lash extensions bali'],
      ['Nail\u00a0\u2003Salon', 'nail salon'], ['MEN\'S  Pedicure & Gel', "men's pedicure & gel"],
      [' ' + 'K'.repeat(80) + ' ', 'k'.repeat(80)], ['A  '.repeat(40), 'a '.repeat(40).trim()],
      ['   ', undefined], ['K'.repeat(81), undefined], ['Caf\u00c9', undefined],
    ];
    for (const [value, want] of untidy) {
      const { body } = await adArrival(`&lgc=111&lgk=${encodeURIComponent(value)}`);
      assert.equal(body.ad.k, want, JSON.stringify(value));
      const v = validateSave(body);
      assert.equal(v.ok, true, JSON.stringify(value));
      assert.deepEqual(v.rec.ad, body.ad);
    }
  });

  test('no newer syntax in the inline script (old browsers)', () => {
    const code = V2.replace(/^\s*\/\/.*$/gm, '');
    for (const re of [/=>/, /\b(let|const)\s/, /`/, /\?\./, /\?\?/, /\/[a-z]*[uvsy][a-z]*\.(test|exec)\(/]) assert.ok(!re.test(code), String(re));
  });
});

describe('wa-opener v2: failures and retries (B4)', () => {
  test('failed save: links unchanged by it, retried after 4 s on the same page', async () => {
    const b = makeBrowser({ fetchPlan: ['network'] });
    const texts = await runPage(b, { search: '?gclid=TEST-REF-CHECK' });
    assert.match(texts[0], / My code is [2-9A-Z]{5}\.$/);
    assert.equal(b.timers.length, 1);
    assert.equal(b.timers[0].ms, 4000);
    assert.equal(state(b).cur.ok, 0);
    b.timers[0].fn();
    await settle();
    assert.equal(b.calls.length, 2);
    assert.equal(b.calls[1].body.n, 2);
    assert.equal(state(b).cur.ok, 1);
  });

  test('unsaved record is retried on a later page and on a bfcache restore, max 5 attempts', async () => {
    const b = makeBrowser({ fetchPlan: [503, 503, 503, 503, 503, 503, 503] });
    await runPage(b, { search: '?gclid=TEST-REF-CHECK' }); // attempt 1
    b.timers.shift().fn(); await settle(); // attempt 2 (same page)
    await runPage(b, { path: '/services' }); // attempt 3 (later page)
    b.listeners.pageshow.at(-1)({ persisted: false }); await settle(); // not a restore: nothing
    assert.equal(b.calls.length, 3);
    b.listeners.pageshow.at(-1)({ persisted: true }); await settle(); // attempt 4
    await runPage(b, { path: '/' }); // attempt 5
    await runPage(b, { path: '/journal' }); // none left
    assert.deepEqual(b.calls.map((c) => c.body.n), [1, 2, 3, 4, 5]);
    assert.equal(state(b).cur.ok, 0);
  });

  test('a 400 (rejected) is not retried', async () => {
    const b = makeBrowser({ fetchPlan: [400] });
    await runPage(b, { search: '?gclid=TEST-REF-CHECK' });
    assert.equal(b.timers.length, 0);
    await runPage(b, { path: '/services' });
    assert.equal(b.calls.length, 1);
  });

  test('sessionStorage blocked: no ref, v1 text exactly, nothing sent', async () => {
    const opts = { search: '?gclid=TEST-REF-CHECK' };
    const b2 = makeBrowser({ storage: makeStorage({ blocked: true }) });
    const b1 = makeBrowser({ storage: makeStorage({ blocked: true }) });
    assert.deepEqual(await runPage(b2, opts), await runPage(b1, { ...opts, script: V1 }));
    assert.equal(b2.calls.length, 0);
    assert.match((await runPage(makeBrowser({ storage: makeStorage({ blocked: true }) }), opts))[0], /I saw your ad and/);
  });

  test('no fetch: no ref, v1 text', async () => {
    const b = makeBrowser({ noFetch: true });
    const texts = await runPage(b, { search: '?gclid=TEST-REF-CHECK' });
    assert.match(texts[0], /^Hi Lollygagss Studio, I saw your ad and /);
  });

  test('odd or empty click ID: no ref, v1 text, nothing sent', async () => {
    for (const search of ['?gclid=', '?gclid=a%20b', '?gclid=' + 'x'.repeat(513), '?gclid=%3Cscript%3E']) {
      const b = makeBrowser();
      const texts = await runPage(b, { search });
      assert.match(texts[0], /^Hi Lollygagss Studio, I saw your ad and /, search);
      assert.equal(b.calls.length, 0, search);
    }
  });

  test('old browsers (no Math.imul, no URLSearchParams): v1 text, nothing sent', async () => {
    const noImul = Object.create(Math); Object.defineProperty(noImul, 'imul', { value: undefined });
    for (const ctxOver of [{ Math: noImul }, { URLSearchParams: undefined }]) {
      const b = makeBrowser();
      const texts = await runPage(b, { search: '?gclid=TEST-REF-CHECK', ctxOver });
      assert.match(texts[0], /^Hi Lollygagss Studio, I saw your ad and /);
      assert.equal(b.calls.length, 0);
      assert.equal(b.storage.data.get('lg_wa_src'), 'ad');
      const withAd = makeBrowser();
      assert.deepEqual(await runPage(withAd, { search: '?gclid=TEST-REF-CHECK' + AD_QUERY, ctxOver }), texts);
      assert.equal(withAd.calls.length, 0);
    }
  });

  test('at most 3 unsaved earlier clicks are kept', async () => {
    const b = makeBrowser({ fetchPlan: Array(40).fill(503) });
    for (const c of ['A1CLICK', 'A2CLICK', 'A3CLICK', 'A4CLICK', 'A5CLICK']) await runPage(b, { search: '?gclid=' + c });
    assert.deepEqual(state(b).pend.map((x) => x.c), ['A2CLICK', 'A3CLICK', 'A4CLICK']);
    assert.equal(state(b).cur.c, 'A5CLICK');
  });

  test('returning to an earlier ad URL does not queue the same click twice', async () => {
    const b = makeBrowser({ fetchPlan: Array(40).fill(503) });
    await runPage(b, { search: '?gclid=FIRSTCLICK' });
    await runPage(b, { search: '?gclid=SECONDCLICK' });
    await runPage(b, { search: '?gclid=FIRSTCLICK' });
    const s = state(b);
    assert.equal(s.cur.c, 'FIRSTCLICK');
    assert.deepEqual(s.pend.map((x) => x.c), ['SECONDCLICK']);
  });

  test('returning to a queued click with a full queue keeps every other unsaved click', async () => {
    const b = makeBrowser({ fetchPlan: Array(60).fill(503) });
    for (const c of ['BCLICK', 'CCLICK', 'DCLICK', 'ECLICK']) await runPage(b, { search: '?gclid=' + c });
    assert.deepEqual(state(b).pend.map((x) => x.c), ['BCLICK', 'CCLICK', 'DCLICK']);
    await runPage(b, { search: '?gclid=CCLICK' });
    assert.equal(state(b).cur.c, 'CCLICK');
    assert.deepEqual(state(b).pend.map((x) => x.c), ['BCLICK', 'DCLICK', 'ECLICK']);
  });

  test('a save still in flight is not sent again on the same page', async () => {
    const b = makeBrowser({ fetchPlan: ['hang'] });
    await runPage(b, { search: '?gclid=TEST-REF-CHECK' });
    b.listeners.pageshow.at(-1)({ persisted: true });
    await settle();
    assert.equal(b.calls.length, 1);
  });

  test('corrupt stored state is replaced on the next ad arrival', async () => {
    const b = makeBrowser();
    b.storage.data.set('lg_wa_ref', '{not json');
    const texts = await runPage(b, { search: '?gclid=TEST-REF-CHECK' });
    assert.match(texts[0], new RegExp(`My code is ${refFor('gclid', 'TEST-REF-CHECK')}\\.$`));
    assert.equal(state(b).cur.ok, 1);
  });

  test('corrupt stored state does not break the links', async () => {
    const b = makeBrowser();
    b.storage.data.set('lg_wa_src', 'ad');
    b.storage.data.set('lg_wa_ref', '{not json');
    const texts = await runPage(b, { path: '/services' });
    assert.match(texts[0], /^Hi Lollygagss Studio, I saw your ad and /);
  });
});

describe('wa-opener v2: everything else reads exactly as v1 (B3)', () => {
  const cases = [
    { name: 'no source', search: '' },
    { name: 'Google Maps', search: '?utm_source=google&utm_medium=gbp_post' },
    { name: 'Instagram', search: '?utm_source=ig' },
    { name: 'Facebook referrer', referrer: 'https://m.facebook.com/' },
    { name: 'Threads', search: '?utm_source=threads' },
    { name: 'Pinterest', referrer: 'https://www.pinterest.com.au/' },
    { name: 'Google search', referrer: 'https://www.google.co.id/' },
  ];
  for (const c of cases) {
    for (const lang of ['en', 'id']) {
      test(`${c.name} (${lang})`, async () => {
        const opts = { search: c.search || '', referrer: c.referrer || '', lang, lines: lang === 'id' ? ID_LINES : EN_LINES };
        const b2 = makeBrowser(), b1 = makeBrowser();
        assert.deepEqual(await runPage(b2, opts), await runPage(b1, { ...opts, script: V1 }));
        assert.equal(b2.calls.length, 0);
        assert.equal(b2.storage.data.get('lg_wa_src'), b1.storage.data.get('lg_wa_src'));
      });
    }
  }

  test('only the code sentence is added: v2 text minus " My code is XXXXX." / " Kode saya XXXXX." equals v1', async () => {
    for (const [lang, lines] of [['en', EN_LINES], ['id', ID_LINES]]) {
      const opts = { search: '?gclid=TEST-REF-CHECK', lang, lines };
      const v2 = await runPage(makeBrowser(), opts);
      const v1 = await runPage(makeBrowser(), { ...opts, script: V1 });
      assert.deepEqual(v2.map((t) => t.replace(/ (My code is|Kode saya) [2-9A-Z]{5}\.$/, '')), v1);
    }
  });

  test('a request without ending punctuation gets a full stop before the code; ! and ? are kept', async () => {
    const r = refFor('gclid', 'TEST-REF-CHECK');
    const texts = await runPage(makeBrowser(), { search: '?gclid=TEST-REF-CHECK', lines: ['Hi Lollygagss Studio, I have a question', 'Hi Lollygagss Studio, can I book today?', 'Hi Lollygagss Studio, I want nails!'] });
    assert.deepEqual(texts, [
      `Hi Lollygagss Studio, I saw your ad and I have a question. My code is ${r}.`,
      `Hi Lollygagss Studio, I saw your ad and can I book today? My code is ${r}.`,
      `Hi Lollygagss Studio, I saw your ad and I want nails! My code is ${r}.`,
    ]);
    const id = await runPage(makeBrowser(), { search: '?gclid=TEST-REF-CHECK', lang: 'id', lines: ['Halo Lollygagss Studio, saya mau booking'] });
    assert.deepEqual(id, [`Halo Lollygagss Studio, saya lihat iklannya dan mau booking. Kode saya ${r}.`]);
  });

  test('links that are not wa.me openers are left alone', async () => {
    const b = makeBrowser();
    const texts = await runPage(b, { search: '?gclid=TEST-REF-CHECK', lines: ['Something else entirely.'] });
    assert.deepEqual(texts, ['Something else entirely.']);
  });
});
