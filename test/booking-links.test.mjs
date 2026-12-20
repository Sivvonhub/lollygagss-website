// Fresha booking link guards. Every booking link goes straight to Fresha's
// current booking page: the en-GB base on lang="en" pages (and in llms.txt
// and vercel.json), the id base on lang="id" pages, with no redirect.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const ROOT = new URL('..', import.meta.url).pathname;
process.chdir(ROOT);

const SLUG = 'lollygagss-studio-kuta-utara-jl-persada-ii-no-4b-ntnu6pao';
const BASE = {
  en: `https://www.fresha.com/en-GB/a/${SLUG}/booking`,
  id: `https://www.fresha.com/id/a/${SLUG}/booking`,
};
const PROFILE = `https://www.fresha.com/en-GB/a/${SLUG}`;

// The 22 service params, exactly as Fresha's booking page takes them.
const SERVICE_PARAMS = new Set([
  'offerItems=sv%3A27443577', // Express Manicure
  'offerItems=sv%3A27443583', // Gel Manicure
  'offerItems=sv%3A27443614', // BIAB Manicure
  'offerItems=sv%3A28452259', // Express Pedicure
  'offerItems=sv%3A28452276', // Express Gel Pedicure
  'offerItemId=s%3A26423237', // Classic Pedicure
  'offerItemId=s%3A26423238', // Gel Pedicure
  'offerItems=sv%3A27443597', // Gel Tip Extensions
  'offerItemId=s%3A25981382', // Hard Gel Extensions
  'offerItems=sv%3A27844050', // Nail Art - Effects
  'offerItems=sv%3A27844086', // Nail Art - Simple
  'offerItems=sv%3A27844097', // Nail Art - Detailed
  'offerItems=sv%3A27844157', // Nail Art - Advanced
  'offerItems=sv%3A27443698', // Hard Gel & Extension Removal
  'offerItems=sv%3A27443694', // Gel Removal
  'offerItems=sv%3A27387368', // Classic Lashes
  'offerItems=sv%3A27443755', // Volume Lashes
  'offerItems=sv%3A27443766', // Lash Removal
  'offerItems=sv%3A27845154', // Classic Lash Infill
  'offerItems=sv%3A27845183', // Volume Lash Infill
  'offerItems=sv%3A27645230', // Home Service (within 5 km)
  'offerItems=sv%3A27646253', // Home Service Extended
]);
const GENERAL_QUERY = 'menu=true&share=true&dppub=true';
const serviceQuery = (param) => `menu=true&share=true&${param}&pId=2869775&dppub=true`;

// The Changelog keeps old links as history, and test/ holds the patterns
// these tests check against (this file included); neither is served.
// scripts/ stays in.
const files = execFileSync('git', ['ls-files', '*.html', '*.js', '*.mjs', '*.json', '*.txt'], { encoding: 'utf8' })
  .split('\n').filter((f) => f && f !== 'Lollygagss Website Changelog.txt' && !f.startsWith('test/'));

const URL_RE = /https?:\/\/(?:www\.)?fresha\.com[^"'\s<>)]*/g;
const langOf = (file, text) => (file.endsWith('.html') ? /<html lang="([a-z]+)"/.exec(text)?.[1] : 'en');

const links = [];
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const lang = langOf(file, text);
  for (const m of text.matchAll(URL_RE)) links.push({ file, lang, url: m[0].replace(/&amp;/g, '&') });
}

test('no file links to the old book-now address or to /a/ without a language prefix', () => {
  const old = 'fresha.com/' + 'book-now';
  const bare = /fresha\.com\/a\//;
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    assert.ok(!text.includes(old), `${file} still links to ${old}`);
    assert.ok(!bare.test(text), `${file} has a fresha.com/a/ link without a language prefix`);
  }
});

test('every Fresha link is a booking link on the right base or the JSON-LD profile', () => {
  assert.ok(links.length > 0, 'no Fresha links found');
  for (const { file, lang, url } of links) {
    if (url === PROFILE) continue;
    assert.ok(BASE[lang], `${file}: no booking base for lang "${lang}"`);
    assert.ok(url.startsWith(BASE[lang] + '?'), `${file} (${lang}): ${url}`);
  }
});

test('every booking link is the general link or a service link with a known param, and none has cartId', () => {
  for (const { file, lang, url } of links) {
    if (url === PROFILE) continue;
    assert.ok(!/cartId/i.test(url), `${file}: cartId in ${url}`);
    const query = url.slice(BASE[lang].length + 1);
    if (query === GENERAL_QUERY) continue;
    const param = /^menu=true&share=true&([^&]+)&pId=2869775&dppub=true$/.exec(query)?.[1];
    assert.ok(param && SERVICE_PARAMS.has(param), `${file}: unknown booking query ${query}`);
    assert.equal(query, serviceQuery(param));
  }
});

for (const file of ['services.html', 'id/services.html']) {
  test(`${file}: all 22 service params are linked`, () => {
    const seen = new Set(links.filter((l) => l.file === file)
      .map((l) => /&((?:offerItems=sv|offerItemId=s)%3A\d+)&/.exec(l.url)?.[1]).filter(Boolean));
    assert.deepEqual([...seen].sort(), [...SERVICE_PARAMS].sort());
  });
}

test('/book redirects to the English general booking link, not permanently', () => {
  const book = JSON.parse(readFileSync('vercel.json', 'utf8')).redirects.find((r) => r.source === '/book');
  assert.equal(book.destination, `${BASE.en}?${GENERAL_QUERY}`);
  assert.equal(book.permanent, false);
});
