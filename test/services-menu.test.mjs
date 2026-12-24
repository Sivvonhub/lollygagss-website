// v2.84: the services pages as a menu. Blush heading block, jump buttons, five
// cards, home service as a dark band, reviews under the menu and questions that
// fold open. Every one of the 22 rows keeps its price, time and Book link.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (f) => readFileSync(f, 'utf8');
const count = (s, sub) => s.split(sub).length - 1;

// The 22 rows as they stood on main at v2.83: Fresha service, price, time.
const ROWS = [
  ['offerItems=sv%3A27443577', 120000, '30m'], ['offerItems=sv%3A27443583', 195000, '1h'], ['offerItems=sv%3A27443614', 325000, '1h 30m'],
  ['offerItems=sv%3A28452259', 150000, '30m'], ['offerItems=sv%3A28452276', 225000, '1h 30m'],
  ['offerItemId=s%3A26423237', 225000, '1h'], ['offerItemId=s%3A26423238', 300000, '1h 45m'],
  ['offerItems=sv%3A27443597', 325000, '1h 30m'], ['offerItemId=s%3A25981382', 450000, '3h'],
  ['offerItems=sv%3A27844050', 75000, '30m'], ['offerItems=sv%3A27844086', 150000, '45m'], ['offerItems=sv%3A27844097', 250000, '1h'], ['offerItems=sv%3A27844157', 400000, '1h 30m'],
  ['offerItems=sv%3A27443698', 100000, '45m'], ['offerItems=sv%3A27443694', 75000, '30m'],
  ['offerItems=sv%3A27387368', 250000, '2h'], ['offerItems=sv%3A27443755', 350000, '2h 30m'], ['offerItems=sv%3A27443766', 100000, '30m'],
  ['offerItems=sv%3A27845154', 150000, '1h'], ['offerItems=sv%3A27845183', 250000, '1h 30m'],
  ['offerItems=sv%3A27645230', 100000, '1h+'], ['offerItems=sv%3A27646253', 200000, '1h+'],
];

const PAGES = [
  {
    file: 'services.html', base: 'https://www.fresha.com/en-GB/a/', book: 'Book', p: '',
    jump: ['Manicures', 'Pedicures', 'Extensions', 'Nail art', 'Lashes', 'Home service', 'Questions'],
    titles: ['Manicures', 'Pedicures', 'Extensions and Removal', 'Nail Art', 'Lash Extensions'],
    bands: ['Dry Pedicures <span>No soak</span>', 'Wet Pedicures <span>Soak, callus and heel care, massage</span>', 'Nail Removal',
      'Lash Infills <span>Minimum 50% of lashes remaining, within 3 weeks</span>'],
    art: ['Effects (Cat Eye or Glitter)', 'Simple', 'Detailed', 'Advanced'], artLd: 'Nail Art: ',
    effects: 'Across the full set, or a few accent nails with dots, a line or a single colour.',
    notes: ['fixed price', 'starting price', 'starting price', 'starting price'],
    gone: ['Express is dry and quick', 'Effects is a fixed price', 'start from the amounts listed', 'Display prices in', 'Anything more detailed is'],
    salon: '<a class="journal-card-link" href="/nail-salon-kerobokan">Nail salon in Kerobokan: location, hours and directions →</a>',
    pricesIn: 'Prices in', hsLabel: 'We come to you',
    fx: ['Live exchange rates are not available right now, so prices are shown in rupiah.', 'Approximate. You pay in rupiah: cash, QRIS or Indonesian bank transfer.'],
  },
  {
    file: 'id/services.html', base: 'https://www.fresha.com/id/a/', book: 'Pesan', p: '/id',
    jump: ['Manikur', 'Pedikur', 'Ekstensi', 'Seni Kuku', 'Bulu Mata', 'Ke rumah', 'Pertanyaan'],
    titles: ['Manikur', 'Pedikur', 'Ekstensi dan Pelepasan', 'Seni Kuku', 'Extension Bulu Mata'],
    bands: ['Pedikur Kering <span>Tanpa rendam</span>', 'Pedikur Basah <span>Rendam, perawatan kapalan dan tumit, pijat</span>', 'Pelepasan Kuku',
      'Isi Ulang Bulu Mata <span>Minimal 50% bulu mata tersisa, dalam 3 minggu</span>'],
    art: ['Effects (Cat Eye atau Glitter)', 'Sederhana', 'Detail', 'Lanjutan'], artLd: 'Seni Kuku: ',
    effects: 'Di seluruh kuku, atau beberapa kuku aksen dengan titik, garis, atau satu warna.',
    notes: ['harga tetap', 'harga mulai dari', 'harga mulai dari', 'harga mulai dari'],
    gone: ['Express adalah pedikur kering dan cepat', 'Nail art Effects berharga tetap', 'mulai dari jumlah yang tercantum', 'Tampilkan harga dalam', 'Desain yang lebih detail masuk ke'],
    salon: '<a class="journal-card-link" href="/id/salon-kuku-kerobokan">Salon kuku di Kerobokan: lokasi, jam buka dan petunjuk arah →</a>',
    pricesIn: 'Harga dalam', hsLabel: 'Kami datang ke tempat Anda',
    fx: ['Kurs terkini sedang tidak tersedia, jadi harga ditampilkan dalam rupiah.', 'Perkiraan. Pembayaran dalam rupiah: tunai, QRIS atau transfer bank Indonesia.'],
  },
];

for (const P of PAGES) {
  const html = read(P.file);
  const main = html.slice(html.indexOf('<main id="main">'), html.indexOf('</main>'));
  const css = /<style>\s*:root[\s\S]*?<\/style>/.exec(html)[0];

  test(`${P.file}: all 22 rows keep the price, time and Book link they had on main`, () => {
    const rows = main.split('<tr>').slice(1).map((tr) => ({
      name: /class="svc-name">([^<]+)</.exec(tr)?.[1],
      price: /class="svc-price" data-idr="(\d+)">Rp ([\d.]+)</.exec(tr),
      dur: /class="svc-dur">([^<]+)</.exec(tr)?.[1],
      href: /<a class="btn-book-row" href="([^"]+)" target="_blank" rel="noopener">([^<]+)<\/a>/.exec(tr),
    })).filter((r) => r.price);
    assert.equal(rows.length, 22);
    const seen = [];
    for (const r of rows) {
      assert.ok(r.name && r.dur && r.href, `${r.name}: name, time and Book link`);
      assert.equal(+r.price[1], +r.price[2].replace(/\./g, ''), `${r.name}: the shown price is its data-idr`);
      assert.equal(r.href[2], P.book);
      const param = /&((?:offerItems=sv|offerItemId=s)%3A\d+)&/.exec(r.href[1])[1];
      assert.equal(r.href[1], `${P.base}lollygagss-studio-kuta-utara-jl-persada-ii-no-4b-ntnu6pao/booking?menu=true&share=true&${param}&pId=2869775&dppub=true`);
      seen.push([param, +r.price[1], r.dur.trim()]);
    }
    const key = (r) => r[0];
    const sort = (a) => [...a].sort((x, y) => key(x).localeCompare(key(y)));
    assert.deepEqual(sort(seen), sort(ROWS));
  });

  test(`${P.file}: five cards, one dark home service band, and jump buttons that each open one section`, () => {
    const cards = [...main.matchAll(/<div class="svc-section mv-card" id="([^"]+)">/g)].map((m) => m[1]);
    assert.deepEqual([...main.matchAll(/<div class="mv-head">[\s\S]*?<h2 class="section-title">([^<]+)<\/h2>/g)].map((m) => m[1]), [P.titles[0], P.titles[1], P.titles[2], P.titles[3], P.titles[4]]);
    assert.equal(count(main, '<div class="mv-hs" id="home-service">'), 1);
    assert.ok(main.includes(`<p class="section-label">${P.hsLabel}</p>`));
    const bar = /<div class="svc-jump"[^>]*>([\s\S]*?)<\/div>/.exec(main)[1];
    const links = [...bar.matchAll(/<a href="#([^"]+)">([^<]+)<\/a>/g)];
    assert.deepEqual(links.map((m) => m[1]), ['nail-services', 'pedicures', 'extensions', 'nail-art', 'lash-extensions', 'home-service', 'questions']);
    assert.deepEqual(links.map((m) => m[2]), P.jump);
    for (const [, id] of links) assert.equal(count(html, ` id="${id}"`), 1, `one #${id}`);
    // The cards are in the page in the order of the jump buttons (what phones show). On laptops the grid
    // puts Manicures beside Extensions and Removal, Pedicures beside Lashes, and Nail Art across both.
    assert.deepEqual(cards, ['nail-services', 'pedicures', 'extensions', 'nail-art', 'lash-extensions']);
    assert.match(css, /#nail-services \{ grid-area:1 \/ 1; \} #extensions \{ grid-area:1 \/ 2; \}/);
    assert.match(css, /#pedicures \{ grid-area:2 \/ 1; \} #lash-extensions \{ grid-area:2 \/ 2; \}/);
    assert.match(css, /#nail-art \{ grid-area:3 \/ 1 \/ auto \/ -1; \}/);
    assert.match(css, /@media\(max-width:999px\) \{\s*\.mv-cols \{ display:flex; flex-direction:column;/);
  });

  test(`${P.file}: reviews sit under the menu, then six questions that fold open with the first one open`, () => {
    const at = (s) => { const i = main.indexOf(s); assert.ok(i > 0, s); return i; };
    assert.ok(at('id="home-service"') < at('<div class="reviews-section reveal" id="reviews">'));
    assert.ok(at('id="reviews"') < at('<div class="faq-section reveal" id="questions">'));
    assert.ok(at('class="mv-wrap"') < at('id="home-service"'));
    const items = [...main.matchAll(/<details class="faq-item"( open)?>\s*<summary><h3 class="faq-q">[^<]+<\/h3><\/summary>\s*<div class="faq-a">[\s\S]*?<\/div>\s*<\/details>/g)];
    assert.equal(items.length, 6);
    assert.deepEqual(items.map((m) => Boolean(m[1])), [true, false, false, false, false, false]);
    assert.equal(count(main, '<div class="faq-item">'), 0);
  });

  test(`${P.file}: pedicure, removal and infill headings are bands, and the dropped lines are gone`, () => {
    assert.deepEqual([...main.matchAll(/<h3 class="mv-h3">([\s\S]*?)<\/h3>/g)].map((m) => m[1]), P.bands);
    for (const g of P.gone) assert.ok(!main.includes(g), `still there: ${g}`);
    assert.ok(!/class="(?:design-note|pedi-grid|pedi-sub|svc-header|section-divider)"/.test(main));
    // Service names stay Express and Classic.
    for (const n of ['Express Pedicure', 'Express Gel Pedicure', 'Classic Pedicure', 'Gel Pedicure']) assert.ok(main.includes(`<div class="svc-name">${n}</div>`), n);
  });

  test(`${P.file}: nail art rows drop the prefix, keep "fixed" and "starting" beside each price, and the structured data keeps its names`, () => {
    const card = main.slice(main.indexOf('id="nail-art"'), main.indexOf('<div class="mv-more">', main.indexOf('id="nail-art"')));
    assert.deepEqual([...card.matchAll(/<div class="svc-name">([^<]+)<\/div>/g)].map((m) => m[1]), P.art);
    assert.deepEqual([...card.matchAll(/<div class="svc-note">([^<]+)<\/div>/g)].map((m) => m[1]), P.notes);
    assert.ok(card.includes(`<div class="svc-desc">${P.effects}</div>`));
    assert.ok(!main.includes(`<div class="svc-name">${P.artLd}`));
    for (const n of P.art) assert.equal(count(html, `"name": "${P.artLd}${n}"`), 1, `JSON-LD keeps ${P.artLd}${n}`);
  });

  test(`${P.file}: one currency menu for phones, kept in step with the top bar, and the rates message is still there`, () => {
    assert.equal(count(main, 'class="pill'), 0, 'no currency buttons');
    assert.ok(!html.includes('setCurrencyPill'));
    const sel = /<label class="mv-curs">([^<]+) <select class="mv-cur-select" onchange="setCurrency\(this\.value\)">([\s\S]*?)<\/select><\/label>/.exec(main);
    assert.ok(sel, 'the menu in the heading block');
    assert.equal(sel[1], P.pricesIn);
    assert.deepEqual([...sel[2].matchAll(/<option value="([A-Z]{3})">\1<\/option>/g)].map((m) => m[1]), ['IDR', 'AUD', 'USD', 'EUR', 'GBP']);
    assert.equal(count(html, '<select class="currency-select"'), 1, 'the top bar menu');
    assert.ok(html.includes("document.querySelectorAll('.currency-select, .mv-cur-select').forEach(s => { s.value = currency; });"));
    assert.equal(count(main, '<span class="fx-note" id="fxNote" role="status" hidden></span>'), 1);
    for (const line of P.fx) assert.ok(html.includes(line), line);
    // Phones show the menu in the heading block, laptops the one in the top bar.
    assert.match(css, /\.mv-curs \{ display:none;/);
    assert.match(css, /@media\(max-width:768px\) \{[\s\S]*?\.mv-curs \{ display:flex; \}/);
    assert.match(css, /\.nav-links, \.currency-select \{ display:none; \}/);
  });

  test(`${P.file}: card photos are small whole photos with their own shape, and the links are back`, () => {
    const thumbs = [...main.matchAll(/<picture class="mv-thumb">\s*<source type="image\/avif" srcset="([^"]+)">\s*<source type="image\/webp" srcset="([^"]+)">\s*<img src="([^"]+)" width="(\d+)" height="(\d+)" alt="([^"]+)" loading="lazy" decoding="async">/g)];
    assert.equal(thumbs.length, 5);
    const SHAPE = { 'advanced-3d-nail-art-kerobokan': [400, 533] };
    for (const [, avif, webp, jpg, w, h, alt] of thumbs) {
      for (const f of [avif, webp, jpg]) assert.ok(existsSync(f.slice(1)), `missing ${f}`);
      const name = /\/images\/services\/([a-z0-9-]+)-400w\.jpg$/.exec(jpg)[1];
      assert.deepEqual([+w, +h], SHAPE[name] ?? [400, 300], `${name}: width and height are the file's own`);
      assert.ok(alt.includes('Lollygagss Studio, Kerobokan Bali'));
    }
    const rule = /\.mv-thumb img \{([^}]*)\}/.exec(css)[1];
    assert.match(rule, /width:auto/);
    assert.doesNotMatch(rule, /object-fit|border-radius/, 'no cropping frame');
    assert.ok(main.includes(P.salon), 'nail salon link in Manicures');
    for (const href of ['/manicure-kerobokan', '/biab-manicure-kerobokan', '/pedicure-kerobokan', '/nail-art-kerobokan', '/lash-extensions-kerobokan', '/home-service-bali']) {
      assert.ok(main.includes(`<a class="journal-card-link" href="${P.p}${href}">`), `${P.p}${href}`);
    }
  });

  test(`${P.file}: links inside the cards are in quiet sentence-case type, with the same words`, () => {
    const rule = /\.mv-card \.journal-card-link \{([^}]*)\}/.exec(css)[1];
    assert.match(rule, /text-transform:none/);
    assert.match(rule, /font-size:13\.5px/);
    assert.match(rule, /letter-spacing:\.2px/);
    // Ten links in the five cards, each still carrying its full wording and arrow.
    const cards = main.slice(main.indexOf('<div class="mv-cols">'), main.indexOf('id="home-service"'));
    const links = cards.match(/<a class="journal-card-link" href="[^"]+">[^<]+<\/a>/g);
    assert.equal(links.length, 10);
    for (const l of links) assert.match(l, /\u2192<\/a>$/);
    // The home service band keeps its own link style.
    assert.doesNotMatch(css, /\.mv-hs-text \.journal-card-link \{[^}]*text-transform:none/);
  });

  test(`${P.file}: buttons are at least 44 px tall, one H1, no em dash`, () => {
    assert.match(css, /\.mv-bar \.svc-jump a \{[^}]*min-height:44px/);
    assert.match(css, /\.mv-card \.btn-book-row, \.mv-hs \.btn-book-row \{[^}]*min-height:44px/);
    assert.match(css, /\.mv-curs select \{[^}]*min-height:44px/);
    assert.match(css, /details\.faq-item > summary \{[^}]*min-height:44px/);
    assert.equal(count(html, '<h1'), 1);
    assert.ok(!main.includes('\u2014'), 'em dash in the page');
  });
}

test('services pages: the two languages have the same structure', () => {
  const shape = (f) => read(f).slice(read(f).indexOf('<main id="main">'), read(f).indexOf('</main>'))
    .replace(/>[^<]+</g, '><').replace(/(href|alt|aria-label|srcset|src)="[^"]*"/g, '$1=""').replace(/id="reviews-(summary|grid)-[a-z-]+"/g, 'id="reviews-$1"').replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ');
  assert.equal(shape('id/services.html'), shape('services.html'));
});
