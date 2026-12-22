// Pedicure pages (Dec 2026 rebuild in the home service layout): one H1, the
// four Book buttons on the same Fresha URLs as before, every shown price with
// data-idr and equal to services.html, the ten FAQ items equal to the FAQPage
// JSON-LD, the three pictures with alt text in the page's language, and no
// em dash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const read = (f) => readFileSync(ROOT + f, 'utf8');
const decode = (s) => s
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/\s+/g, ' ').trim();
const rpToInt = (s) => parseInt(s.replace(/\./g, ''), 10);
const ldBlock = (html, type) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map((m) => JSON.parse(m[1])).find((o) => o['@type'] === type);

const SLUG = 'lollygagss-studio-kuta-utara-jl-persada-ii-no-4b-ntnu6pao';
const SERVICES = [
  ['Express Pedicure', 'offerItems=sv%3A28452259'],
  ['Express Gel Pedicure', 'offerItems=sv%3A28452276'],
  ['Classic Pedicure', 'offerItemId=s%3A26423237'],
  ['Gel Pedicure', 'offerItemId=s%3A26423238'],
];
const bookUrl = (base, p) => `https://www.fresha.com/${base}/a/${SLUG}/booking?menu=true&share=true&${p}&pId=2869775&dppub=true`;

const PAGES = [
  {
    lang: 'en', file: 'pedicure-kerobokan.html', services: 'services.html', base: 'en-GB', book: 'Book',
    h1: 'Pedicure in Kerobokan',
    alts: {
      'pedicure-basin-kerobokan': 'A copper foot bath with frangipani flowers, rolled white towels and sliced lime',
      'pedicure-express-dry-kerobokan': 'A rolled white towel, a nail file, a buffer, nail vitamin oil and a frangipani flower on a wooden table',
      'pedicure-classic-soak-kerobokan': 'Warm water poured from a white kettle into a copper foot bath',
    },
    hs: 'home-service-bali.html',
  },
  {
    lang: 'id', file: 'id/pedicure-kerobokan.html', services: 'id/services.html', base: 'id', book: 'Pesan',
    h1: 'Pedicure di Kerobokan',
    alts: {
      'pedicure-basin-kerobokan': 'Baskom rendam kaki tembaga dengan bunga kamboja, handuk putih yang digulung dan irisan jeruk nipis',
      'pedicure-express-dry-kerobokan': 'Handuk putih yang digulung, kikir kuku, buffer, minyak vitamin kuku dan bunga kamboja di atas meja kayu',
      'pedicure-classic-soak-kerobokan': 'Air hangat dituang dari ketel putih ke baskom rendam kaki tembaga',
    },
    hs: 'id/home-service-bali.html',
  },
];

// Rows of the services price table: name -> { price, dur }
function servicesRows(file) {
  const rows = {};
  for (const tr of read(file).split('<tr>').slice(1)) {
    const name = /class="svc-name">([^<]+)</.exec(tr);
    const price = /class="svc-price"[^>]*data-idr="(\d+)"/.exec(tr);
    const dur = /class="svc-dur">([^<]+)</.exec(tr);
    if (name && price) rows[decode(name[1])] = { price: +price[1], dur: dur ? dur[1].trim() : '' };
  }
  return rows;
}

for (const P of PAGES) {
  const html = read(P.file);
  const main = html.slice(html.indexOf('<main>'), html.indexOf('</main>'));
  const rows = servicesRows(P.services);

  test(`${P.file}: one H1`, () => {
    const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)];
    assert.equal(h1s.length, 1);
    assert.equal(decode(h1s[0][1]), P.h1);
  });

  test(`${P.file}: four Book buttons on the same Fresha URLs, in the menu rows`, () => {
    const btns = [...main.matchAll(/<span class="hs-row-name">([^<]+)<\/span>[\s\S]*?<a class="btn-book-row" href="([^"]+)" target="_blank" rel="noopener">([^<]+)<\/a>/g)];
    assert.equal(btns.length, 4);
    btns.forEach(([, name, href, label], i) => {
      assert.equal(name, SERVICES[i][0]);
      assert.equal(href.replace(/&amp;/g, '&'), bookUrl(P.base, SERVICES[i][1]), `${name} URL`);
      assert.equal(label, P.book);
    });
  });

  test(`${P.file}: menu prices and times equal ${P.services}, and the Service JSON-LD`, () => {
    const items = [...main.matchAll(/<span class="hs-row-name">([^<]+)<\/span><span class="hs-row-time">([^<]+)<\/span>[\s\S]*?<p class="hs-row-price"><span data-idr="(\d+)">Rp ([\d.]+)<\/span>/g)];
    assert.equal(items.length, 4);
    const ld = ldBlock(html, 'Service');
    const offers = Object.fromEntries(ld.hasOfferCatalog.itemListElement.map((o) => [o.itemOffered.name, +o.price]));
    for (const [, name, time, idr, shown] of items) {
      assert.ok(rows[name], `${name} on ${P.services}`);
      assert.equal(+idr, rpToInt(shown), `${name}: data-idr equals shown price`);
      assert.equal(+idr, rows[name].price, `${name}: price`);
      assert.equal(time, rows[name].dur, `${name}: time`);
      assert.equal(+idr, offers[name], `${name}: Service JSON-LD offer`);
    }
  });

  test(`${P.file}: every price shown in a price element has data-idr showing its own amount`, () => {
    const priced = [...main.matchAll(/data-idr="(\d+)">Rp ([\d.]+)</g)];
    // hero fact 1, menu 4, band fees 2, band minimums 2
    assert.equal(priced.length, 9);
    for (const [, idr, shown] of priced) assert.equal(+idr, rpToInt(shown));
    // No price outside running text without data-idr: strip FAQ answers and the Good to Know texts, which keep
    // their prices in the sentence word for word, then every "Rp n" must sit right after a data-idr opening tag.
    const rest = main.replace(/<div class="faq-a">[\s\S]*?<\/div>/g, '').replace(/<p class="hs-who-t">[\s\S]*?<\/p>/g, '');
    const all = (rest.match(/Rp [\d.]+/g) || []).length;
    const tagged = (rest.match(/data-idr="\d+">Rp [\d.]+/g) || []).length;
    assert.equal(all, tagged, 'every price element carries data-idr');
  });

  test(`${P.file}: band cards are the ones on ${P.hs}`, () => {
    const bands = (s) => /\n {2}<div class="hs-bands">\n[\s\S]*?\n {2}<\/div>\n/.exec(s)[0];
    assert.equal(bands(main), bands(read(P.hs)));
  });

  test(`${P.file}: every jump button opens a section on the page`, () => {
    const row = /<div class="jump-row">([\s\S]*?)<\/div>/.exec(main);
    const ids = [...row[1].matchAll(/<a href="#([^"]+)">/g)].map((m) => m[1]);
    assert.deepEqual(ids, ['prices', 'dry-or-wet', 'good-to-know', 'home-service', 'reviews', 'questions']);
    for (const id of ids) assert.equal(html.split(` id="${id}"`).length - 1, 1, `one #${id}`);
  });

  test(`${P.file}: the manicure link opens the nail salon page`, () => {
    assert.ok(main.includes(P.lang === 'en' ? '<a href="/nail-salon-kerobokan">a manicure</a>' : '<a href="/id/salon-kuku-kerobokan">manicure</a>'));
  });

  test(`${P.file}: FAQPage JSON-LD equals the visible FAQ (ten details, first open)`, () => {
    const ld = ldBlock(html, 'FAQPage');
    const visible = [...main.matchAll(/<details class="faq-item"( open)?>\s*<summary><h3 class="faq-q">([\s\S]*?)<\/h3><\/summary>\s*<div class="faq-a">([\s\S]*?)<\/div>\s*<\/details>/g)];
    assert.equal(visible.length, 10);
    assert.equal(ld.mainEntity.length, 10);
    assert.deepEqual(visible.map((m) => !!m[1]), [true, ...Array(9).fill(false)], 'only the first is open');
    visible.forEach((m, i) => {
      assert.equal(decode(m[2]), ld.mainEntity[i].name);
      assert.equal(decode(m[3]), ld.mainEntity[i].acceptedAnswer.text);
    });
  });

  test(`${P.file}: three pictures with alt text in the page's language, every file present`, () => {
    const imgs = [...main.matchAll(/<img class="[^"]*" src="\/images\/services\/([a-z-]+)-800w\.jpg"[\s\S]*?alt="([^"]*)"\s+([^>]*)>/g)];
    assert.deepEqual(imgs.map((m) => m[1]), Object.keys(P.alts));
    for (const [, name, alt, rest] of imgs) {
      assert.equal(alt, P.alts[name], `${name} alt`);
      if (name === 'pedicure-basin-kerobokan') { assert.match(rest, /fetchpriority="high"/); assert.doesNotMatch(rest, /loading=/); }
      else assert.match(rest, /loading="lazy"/);
    }
    const refs = new Set([...main.matchAll(/\/images\/services\/pedicure-[a-z-]+-\d+w\.(?:jpg|webp|avif)/g)].map((m) => m[0]));
    assert.equal(refs.size, 36, '3 pictures x 4 widths x 3 formats');
    for (const r of refs) assert.ok(existsSync(ROOT + r.slice(1)), `${r} is missing`);
    assert.doesNotMatch(html, /og:image" content="[^"]*pedicure/, 'og:image unchanged');
  });

  test(`${P.file}: no em dash, no typed rating, old layout gone`, () => {
    assert.ok(!html.includes('—'), 'no em dash');
    assert.doesNotMatch(html, /5\.0 (on|di) Google/, 'no typed rating');
    for (const s of ['svc-table', 'book-banner', 'pedi-grid', 'lp-hero-solo', 'PHOTO SLOT']) assert.ok(!main.includes(s), `${s} gone`);
    assert.ok(html.includes("fetch('/api/reviews').then(function (r) { return r.ok ? r.json() : null; })"), 'live review script');
    assert.match(main, /<p class="fx-note" id="fxNote" role="status" hidden><\/p>/);
  });
}
