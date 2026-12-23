// api/_ref-shared.js: job B5, the WhatsApp click reference for Google ad
// visitors. Shared by api/r.js (save) and api/ref-report.js (lookup). Vercel
// excludes path segments starting with "_" from routing, so this file is not
// itself an endpoint.
//
// The browser side is the inline "wa-opener v2" block in each HTML page. It
// works out a 5-character reference from the click ID (refFor below, same
// calculation in the page), shows it in the WhatsApp opening line at once,
// and saves the record here in the background. A link never waits on this.
//
// Storage (same Upstash Redis database as the arrival beacon, separate key
// prefix "wref:" so the beacon's "hitm:" keys and its report are untouched):
//   wref:<REF>             hash, one field per click ("<type>:<click id>"),
//                          value = JSON record. Two click IDs that happen to
//                          share a reference are both kept.
//   wref:day:<WITA date>   set of references saved that day (non-test)
//   wref:tday:<WITA date>  set of references saved that day (test, bcn=test)
//   wref:capped:<WITA date> HyperLogLog of clicks ("<type>:<click id>")
//                          refused by the daily cap: page retries are not
//                          counted twice, and it never grows past ~12 KB
//   wref:cappedtest:<WITA date> the same for test records (cap 200 a day)
// Every key expires after 100 days, so each record outlives Google's 90-day
// window for offline conversion uploads.
//
// Stored per record: reference, click ID exactly as received and its type,
// any other click IDs on the same URL, landing path (bucketed against the
// beacon's allow-list), page language, arrival time (visitor's clock), saved
// time (server clock), attempt number, test flag, bot flag. Only when the ad's
// address carried them (lgc, lgg, lgk), an "ad" object with any of: c campaign
// ID, g ad group ID, k the advertiser's keyword (not what the person typed).
// No IP address, user agent, country, referrer, search query or anything else
// about the person.

import { timingSafeEqual } from 'node:crypto';
import { bucketPath, makassarDateKey } from './_hit-shared.js';
import { isBotUA } from './_hit-handler.js';

// No 0 O 1 I L (look-alikes), no vowels A E U Y (no words), no S Z B G
// (read as 5 2 8 6 when copied from a screenshot). 23 symbols, 23^5 = 6,436,343.
export const ALPHABET = '23456789CDFHJKMNPQRTVWX';
export const REF_LEN = 5;
export const REF_RE = new RegExp(`^[${ALPHABET}]{${REF_LEN}}$`);
export const CLICK_TYPES = ['gclid', 'gbraid', 'wbraid']; // precedence order
export const CLICK_ID_RE = /^[A-Za-z0-9_-]{1,512}$/;
export const TTL_SECONDS = 100 * 24 * 60 * 60;
export const DAILY_CAP = 2000; // new non-test records per WITA day
export const TEST_DAILY_CAP = 200; // new test (bcn=test) records per WITA day
export const MAX_ATTEMPTS = 5;
export const MAX_BODY = 4096; // three click IDs of up to 512 characters plus full-length ad fields still fit
export const REPORT_CHUNK = 200; // references per pipelined lookup request
export const KEY_PREFIX = 'wref';

const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const ALLOWED_KEYS = new Set(['r', 'k', 'c', 'ids', 'p', 'l', 't', 'a', 'n', 'ad']);
// Optional ad fields. The inline wa-opener v2 block uses the same patterns
// (test/wa-opener.test.mjs checks both sides agree).
const AD_KEYS = ['c', 'g', 'k'];
const AD_ID_RE = /^[0-9]{1,20}$/;
const AD_KEYWORD_RE = /^[a-z0-9 .&'+_-]{1,80}$/;

export const refKey = (r) => `${KEY_PREFIX}:${r}`;
export const dayKey = (day, test) => `${KEY_PREFIX}:${test ? 'tday' : 'day'}:${day}`;
export const cappedKey = (day, test) => `${KEY_PREFIX}:${test ? 'cappedtest' : 'capped'}:${day}`;

const DAY_MS = 86400000;

// cyrb53: a fast 53-bit string hash. Not for security; it only has to spread
// click IDs evenly and give the same answer here and in the page. The inline
// wa-opener v2 block carries an identical copy (test/wa-opener.test.mjs
// checks both give the same reference).
export function hash53(s) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

export function refFor(type, clickId) {
  let h = hash53(type + ':' + clickId), r = '';
  for (let i = 0; i < REF_LEN; i++) {
    r += ALPHABET.charAt(h % ALPHABET.length);
    h = Math.floor(h / ALPHABET.length);
  }
  return r;
}

// ad: { c: campaign ID, g: ad group ID, k: keyword }, one to three of them.
function validAd(ad) {
  if (!ad || typeof ad !== 'object' || Array.isArray(ad)) return false;
  const keys = Object.keys(ad);
  if (!keys.length || !keys.every((key) => AD_KEYS.includes(key) && typeof ad[key] === 'string')) return false;
  if ('c' in ad && !AD_ID_RE.test(ad.c)) return false;
  if ('g' in ad && !AD_ID_RE.test(ad.g)) return false;
  if ('k' in ad && (!AD_KEYWORD_RE.test(ad.k) || /^ | $|  /.test(ad.k))) return false;
  return true;
}

// Validates a parsed save body. Rejects (never cleans) anything unexpected,
// because the endpoint is public. Returns { ok: true, rec } or { ok: false, error }.
export function validateSave(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { ok: false, error: 'not an object' };
  for (const key of Object.keys(o)) if (!ALLOWED_KEYS.has(key)) return { ok: false, error: 'unknown key' };
  const { r, k, c, ids, p, l, t, a, n } = o;
  if (!CLICK_TYPES.includes(k)) return { ok: false, error: 'bad type' };
  if (typeof c !== 'string' || !CLICK_ID_RE.test(c)) return { ok: false, error: 'bad click id' };
  if (typeof r !== 'string' || !REF_RE.test(r) || r !== refFor(k, c)) return { ok: false, error: 'bad ref' };
  if (!ids || typeof ids !== 'object' || Array.isArray(ids)) return { ok: false, error: 'bad ids' };
  for (const [key, val] of Object.entries(ids)) {
    if (!CLICK_TYPES.includes(key) || typeof val !== 'string' || !CLICK_ID_RE.test(val)) return { ok: false, error: 'bad ids' };
  }
  if (ids[k] !== c) return { ok: false, error: 'bad ids' };
  for (const earlier of CLICK_TYPES.slice(0, CLICK_TYPES.indexOf(k))) {
    if (earlier in ids) return { ok: false, error: 'bad precedence' };
  }
  if (typeof p !== 'string' || p.length > 200 || p[0] !== '/') return { ok: false, error: 'bad path' };
  if (l !== 'en' && l !== 'id') return { ok: false, error: 'bad lang' };
  if (t !== 0 && t !== 1) return { ok: false, error: 'bad test flag' };
  if (typeof a !== 'string' || !ISO_RE.test(a) || !Number.isFinite(Date.parse(a))) return { ok: false, error: 'bad time' };
  if (!Number.isInteger(n) || n < 1 || n > MAX_ATTEMPTS) return { ok: false, error: 'bad attempt' };
  if ('ad' in o && !validAd(o.ad)) return { ok: false, error: 'bad ad fields' };
  const cleanIds = {};
  for (const key of CLICK_TYPES) if (key in ids) cleanIds[key] = ids[key];
  const rec = { r, k, c, ids: cleanIds, p: bucketPath(p), l, t, a, n };
  if ('ad' in o) rec.ad = o.ad;
  return { ok: true, rec };
}

// The arrival time comes from the visitor's clock. A value more than a day
// ahead of the server or older than the record's lifetime is not trusted:
// the record is still saved, with a: null (the saved time s is always set).
export function plausibleArrival(a, now) {
  const t = Date.parse(a), n = now.getTime();
  return t <= n + DAY_MS && t >= n - TTL_SECONDS * 1000 ? a : null;
}

function parseBody(raw) {
  let body = raw;
  if (Buffer.isBuffer(body)) body = body.toString('utf8');
  if (typeof body !== 'string' || body.length === 0 || body.length > MAX_BODY) return null;
  try { return JSON.parse(body); } catch { return null; }
}

// The Upstash client turns JSON strings back into objects on read by
// default; accept either form.
function asRecord(v) {
  if (v && typeof v === 'object') return v;
  if (typeof v === 'string') { try { return JSON.parse(v); } catch { return null; } }
  return null;
}

// POST /api/r with a text/plain JSON body. 200 saved (or already saved),
// 400 invalid, 503 daily cap reached or storage unavailable.
export function createRefHandler(redis, now = () => new Date()) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    if (req.method !== 'POST') return res.status(405).end();

    const parsed = parseBody(req.body);
    const v = validateSave(parsed);
    if (!v.ok) {
      // Log the reference (never the click ID) when it is well formed, so a
      // ref that was refused as invalid can be found in the function logs.
      const r = parsed && typeof parsed.r === 'string' && REF_RE.test(parsed.r) ? parsed.r : undefined;
      console.log(JSON.stringify({ evt: 'ref', r, outcome: 'invalid', error: v.error }));
      return res.status(400).json({ ok: 0, error: v.error });
    }
    if (!redis) return res.status(503).json({ ok: 0, error: 'storage not configured' });

    const rec = v.rec;
    const ua = String((req.headers && req.headers['user-agent']) || '').slice(0, 300);
    const stamp = now();
    const day = makassarDateKey(stamp);
    const field = `${rec.k}:${rec.c}`;
    const key = refKey(rec.r);

    try {
      if (await redis.hexists(key, field)) {
        console.log(JSON.stringify({ evt: 'ref', r: rec.r, outcome: 'duplicate' }));
        return res.status(200).json({ ok: 1, dup: 1 });
      }
      // Separate caps: 2,000 new real records and 200 new test records a day.
      const count = Number(await redis.scard(dayKey(day, rec.t))) || 0;
      if (count >= (rec.t ? TEST_DAILY_CAP : DAILY_CAP)) {
        const p = redis.pipeline();
        p.pfadd(cappedKey(day, rec.t), field);
        p.expire(cappedKey(day, rec.t), TTL_SECONDS);
        await p.exec();
        console.log(JSON.stringify({ evt: 'ref', r: rec.r, outcome: 'capped', t: rec.t }));
        return res.status(503).json({ ok: 0, error: 'daily cap' });
      }
      const stored = { ...rec, a: plausibleArrival(rec.a, stamp), bot: isBotUA(ua) ? 1 : 0, s: stamp.toISOString() };
      const p = redis.pipeline();
      p.hsetnx(key, field, JSON.stringify(stored));
      p.expire(key, TTL_SECONDS);
      p.sadd(dayKey(day, rec.t), rec.r);
      p.expire(dayKey(day, rec.t), TTL_SECONDS);
      await p.exec();
      console.log(JSON.stringify({ evt: 'ref', r: rec.r, outcome: 'saved', t: rec.t }));
      return res.status(200).json({ ok: 1 });
    } catch (err) {
      console.error('ref: redis write failed:', err.message);
      return res.status(503).json({ ok: 0, error: 'storage error' });
    }
  };
}

export function isAuthorized(req, secret) {
  if (!secret) return false;
  const header = (req.headers && req.headers['authorization']) || '';
  const prefix = 'Bearer ';
  if (!header.startsWith(prefix)) return false;
  const a = Buffer.from(header.slice(prefix.length));
  const b = Buffer.from(secret);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function present(rec) {
  const ad = rec.ad || {};
  return {
    ref: rec.r,
    clickId: rec.c,
    type: rec.k,
    allClickIds: rec.ids,
    campaignId: ad.c ?? null,
    adGroupId: ad.g ?? null,
    keyword: ad.k ?? null,
    landingPath: rec.p,
    lang: rec.l,
    arrivedUtc: rec.a,
    savedUtc: rec.s,
    savedWitaDate: makassarDateKey(new Date(rec.s)),
    attempt: rec.n,
    test: rec.t,
    bot: rec.bot,
  };
}

// GET /api/ref-report?days=N[&tests=1]  or  GET /api/ref-report?ref=K7Q2
// Same secret and same 404-on-bad-auth rule as /api/hit-report.
export function createRefReportHandler(redis, secret, now = () => new Date()) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    if (!isAuthorized(req, secret)) return res.status(404).end();
    if (!redis) return res.status(500).json({ error: 'Redis not configured' });

    const query = req.query || {};
    try {
      if (query.ref !== undefined) {
        const ref = String(query.ref).trim().toUpperCase().slice(0, 20);
        if (!REF_RE.test(ref)) {
          return res.status(200).json({ ref, found: false, validFormat: false, note: `A reference is ${REF_LEN} characters from ${ALPHABET}.` });
        }
        const all = (await redis.hgetall(refKey(ref))) || {};
        const records = Object.values(all).map(asRecord).filter(Boolean).map(present)
          .sort((x, y) => (x.savedUtc < y.savedUtc ? 1 : -1));
        return res.status(200).json(records.length
          ? { ref, found: true, records }
          : { ref, found: false, validFormat: true, note: 'Not saved: the save never reached the server, was refused by the daily cap (see cappedByDay in the days report) or was rejected as invalid (logged as evt ref, outcome invalid, in the /api/r function logs).' });
      }

      let days = parseInt(query.days, 10);
      if (!Number.isFinite(days) || days < 1) days = 7;
      if (days > 100) days = 100;
      const withTests = query.tests === '1';

      const nowDate = now();
      const dates = [];
      for (let i = days - 1; i >= 0; i--) dates.push(makassarDateKey(new Date(nowDate.getTime() - i * 86400000)));
      const fromUtc = new Date(`${dates[0]}T00:00:00+08:00`).toISOString();

      // Pipelined: one request for the day sets, then one per 200 references,
      // so a 90-day report stays a handful of Upstash round trips.
      const dp = redis.pipeline();
      for (const d of dates) {
        dp.smembers(dayKey(d, false));
        if (withTests) dp.smembers(dayKey(d, true));
      }
      const refs = new Set();
      for (const members of await dp.exec()) for (const r of members || []) refs.add(String(r));

      const seen = new Set();
      const records = [];
      const list = [...refs];
      for (let i = 0; i < list.length; i += REPORT_CHUNK) {
        const hp = redis.pipeline();
        const chunk = list.slice(i, i + REPORT_CHUNK);
        for (const r of chunk) hp.hgetall(refKey(r));
        const hashes = await hp.exec();
        for (const all of hashes) {
          for (const [field, v] of Object.entries(all || {})) {
            const rec = asRecord(v);
            if (!rec || seen.has(field)) continue;
            seen.add(field);
            if (rec.t && !withTests) continue;
            if (!rec.s || rec.s < fromUtc) continue;
            records.push(present(rec));
          }
        }
      }
      records.sort((x, y) => (x.savedUtc < y.savedUtc ? 1 : -1));

      const cp = redis.pipeline();
      for (const d of dates) { cp.pfcount(cappedKey(d, 0)); cp.pfcount(cappedKey(d, 1)); }
      const cappedVals = await cp.exec();
      const cappedByDay = {}, cappedTestByDay = {};
      dates.forEach((d, i) => {
        const n = Number(cappedVals[2 * i]) || 0, nt = Number(cappedVals[2 * i + 1]) || 0;
        if (n) cappedByDay[d] = n;
        if (nt) cappedTestByDay[d] = nt;
      });

      return res.status(200).json({
        timezone: 'Asia/Makassar',
        note: 'Days are Asia/Makassar (WITA, UTC+8) dates by saved time. Times are UTC. arrivedUtc is the visitor\'s clock; savedUtc is the server\'s.',
        days,
        from: dates[0],
        to: dates[dates.length - 1],
        testsIncluded: withTests,
        count: records.length,
        cappedByDay,
        cappedTestByDay,
        records,
      });
    } catch (err) {
      console.error('ref-report error:', err.message);
      return res.status(500).json({ error: 'Lookup failed' });
    }
  };
}
