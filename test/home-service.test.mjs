// Home service pages (PR #85): every price and time shown must equal the same
// service on services.html / id/services.html, the example totals must add up,
// and the FAQPage JSON-LD must equal the visible questions and answers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const read = (f) => readFileSync(ROOT + f, 'utf8');

const decode = (s) => s
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&rarr;/g, '→')
  .replace(/\s+/g, ' ').trim();
const rpToInt = (s) => parseInt(s.replace(/\./g, ''), 10);
const minutes = (d) => {
  const h = /(\d+)h/.exec(d), m = /(\d+)m/.exec(d);
  return (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0);
};

// Rows of the services table: name -> { price, dur }
function servicesRows(file) {
  const rows = {};
  for (const tr of read(file).split('<tr>').slice(1)) {
    const name = /class="svc-name">([^<]+)</.exec(tr);
    const price = /class="svc-price"[^>]*data-idr="(\d+)"/.exec(tr);
    if (!name || !price) continue;
    const dur = /class="svc-dur">([^<]+)</.exec(tr);
    const key = decode(name[1]);
    assert.ok(!(key in rows), `${file}: "${key}" appears twice in the price table`);
    rows[key] = { price: +price[1], dur: dur ? dur[1].trim() : '' };
  }
  return rows;
}

const PAGES = [
  {
    lang: 'en', file: 'home-service-bali.html', services: 'services.html',
    alias: { 'BIAB Manicure': 'BIAB Manicure (Builder Overlay)' },
    nailArt: /^Nail Art:/, nailArtRow: 'Nail art', from: 'from ', to: ' to ',
    travel: ['Home Service (within 5 km)', 'Home Service Extended (5–10 km)', 'Home Service Extended (10–15 km)'],
    examples: [['Gel Manicure', 'Express Gel Pedicure'], ['Classic Lashes', 'Gel Manicure'],
      ['Gel Manicure', 'Express Gel Pedicure', 'Gel Manicure', 'Express Gel Pedicure']],
    pricePhrase: (n) => new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' is Rp ([\\d.]+)', 'g'),
    timePhrase: (n) => new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' (?:takes? )?about (\\d+) hours?(?: (\\d+) minutes)?', 'g'),
    firstVisit: /4 km away,? is Rp ([\d.]+) in total/, group: /7 km away[^.]*pay Rp ([\d.]+) in total/,
  },
  {
    lang: 'id', file: 'id/home-service-bali.html', services: 'id/services.html',
    alias: { 'Manikur BIAB': 'Manikur BIAB (Builder Overlay)' },
    nailArt: /^Seni Kuku:/, nailArtRow: 'Nail art', from: 'mulai ', to: ' sampai ',
    travel: ['Layanan ke Rumah (dalam 5 km)', 'Layanan ke Rumah Jarak Jauh (5–10 km)', 'Layanan ke Rumah Jarak Jauh (10–15 km)'],
    examples: [['Manikur Gel', 'Express Gel Pedicure'], ['Bulu Mata Classic', 'Manikur Gel'],
      ['Manikur Gel', 'Express Gel Pedicure', 'Manikur Gel', 'Express Gel Pedicure']],
    pricePhrase: (n) => new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' Rp ([\\d.]+)', 'g'),
    timePhrase: (n) => new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' sekitar (\\d+) jam(?: (\\d+) menit)?', 'g'),
    firstVisit: /jarak 4 km,? totalnya Rp ([\d.]+)/, group: /jarak 7 km[^.]*totalnya Rp ([\d.]+)/,
  },
];

for (const P of PAGES) {
  const html = read(P.file);
  const rows = servicesRows(P.services);
  const row = (n) => {
    const r = rows[P.alias[n] || n];
    assert.ok(r, `${P.file}: "${n}" not found on ${P.services}`);
    return r;
  };
  const text = decode(html.slice(html.indexOf('<main>'), html.indexOf('</main>')));

  test(`${P.file}: price list rows equal ${P.services}`, () => {
    const list = html.slice(html.indexOf('<ul class="hs-prices">'), html.indexOf('</ul>', html.indexOf('<ul class="hs-prices">')));
    const items = [...list.matchAll(/hs-prices-name">([^<]+)<\/span><span class="hs-prices-dur">([^<]+)<\/span><\/span><span class="hs-prices-amt">([^<]*)<span data-idr="(\d+)">Rp ([\d.]+)<\/span>/g)];
    assert.equal(items.length, (list.match(/<li>/g) || []).length, 'every row parsed');
    assert.ok(items.length >= 10);
    for (const [, rawName, dur, pre, idr, shown] of items) {
      const name = decode(rawName);
      assert.equal(+idr, rpToInt(shown), `${name}: data-idr matches the shown price`);
      if (name === P.nailArtRow) {
        const art = Object.entries(rows).filter(([k]) => P.nailArt.test(k)).map(([, v]) => v);
        assert.equal(art.length, 4, 'four nail art rows');
        assert.equal(pre, P.from);
        assert.equal(+idr, Math.min(...art.map((a) => a.price)), 'nail art "from" price is the lowest tier');
        const mins = art.map((a) => minutes(a.dur));
        const lo = art.find((a) => minutes(a.dur) === Math.min(...mins)).dur;
        const hi = art.find((a) => minutes(a.dur) === Math.max(...mins)).dur;
        assert.equal(dur, lo + P.to + hi, 'nail art time range is shortest to longest');
        continue;
      }
      assert.equal(pre, '', `${name}: no prefix`);
      assert.equal(+idr, row(name).price, `${name}: price`);
      assert.equal(dur, row(name).dur, `${name}: duration`);
    }
  });

  test(`${P.file}: example visits and totals add up`, () => {
    const cards = [...html.matchAll(/<div class="hs-example">[\s\S]*?<p class="hs-price"><span data-idr="(\d+)">Rp ([\d.]+)<\/span><\/p>/g)];
    assert.equal(cards.length, 3);
    P.examples.forEach((parts, i) => {
      const sum = parts.reduce((s, n) => s + row(n).price, 0);
      assert.equal(+cards[i][1], sum, `example ${i + 1}`);
      assert.equal(rpToInt(cards[i][2]), sum, `example ${i + 1} shown`);
    });
    const fee = P.travel.map((n) => rows[n].price);
    const first = +cards[0][1] + fee[0], group = +cards[2][1] + fee[1];
    const m1 = [...text.matchAll(new RegExp(P.firstVisit.source, 'g'))];
    assert.ok(m1.length >= 2, 'first visit total shown under the cards and in the FAQ');
    m1.forEach((m) => assert.equal(rpToInt(m[1]), first, 'first visit total (4 km)'));
    const m2 = P.group.exec(text);
    assert.ok(m2, 'group example in the FAQ');
    assert.equal(rpToInt(m2[1]), group, 'group total (7 km)');
  });

  test(`${P.file}: travel fees and every priced or timed service in the text`, () => {
    const fee = P.travel.map((n) => rows[n].price);
    const cardFees = [...html.matchAll(/<div class="hs-band hs-band-\d">[\s\S]*?data-idr="(\d+)"/g)].map((m) => +m[1]);
    assert.deepEqual(cardFees, fee, 'band card fees');
    const bandList = [...html.slice(html.indexOf('id="pricing"')).matchAll(/<li>[^\n]*?data-idr="(\d+)"[^\n]*?data-idr="(\d+)"/g)].slice(0, 3);
    assert.deepEqual(bandList.map((m) => +m[2]), fee, 'pricing bands travel fees');
    // Longest names first, then masked, so "Gel Pedicure" never matches inside "Express Gel Pedicure".
    let checked = 0, work = text;
    for (const name of Object.keys(rows).sort((a, b) => b.length - a.length)) {
      for (const m of work.matchAll(P.pricePhrase(name))) { assert.equal(rpToInt(m[1]), rows[name].price, `${name} price in text`); checked++; }
      for (const m of work.matchAll(P.timePhrase(name))) {
        assert.equal(+m[1] * 60 + (m[2] ? +m[2] : 0), minutes(rows[name].dur), `${name} time in text`); checked++;
      }
      work = work.split(name).join('#'.repeat(name.length));
    }
    assert.ok(checked >= 8, `prices and times in the text were found (${checked})`);
  });

  test(`${P.file}: FAQPage JSON-LD equals the visible FAQ`, () => {
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    const faq = blocks.find((b) => b['@type'] === 'FAQPage');
    assert.ok(faq, 'FAQPage block');
    const visible = [...html.matchAll(/<h3 class="faq-q">([\s\S]*?)<\/h3>\s*<div class="faq-a">([\s\S]*?)<\/div>/g)]
      .map((m) => [decode(m[1]), decode(m[2])]);
    assert.equal(visible.length, (html.match(/class="faq-item"/g) || []).length, 'every FAQ item parsed');
    assert.deepEqual(faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), visible);
  });

  test(`${P.file}: no typed rating or review`, () => {
    assert.ok(!/5\.0 (on|di) Google/.test(html), 'no typed 5.0');
    assert.ok(!/"(Review|AggregateRating)"/.test(html), 'no Review or AggregateRating JSON-LD');
    assert.ok(!/—/.test(text), 'no em dash in the copy');
  });
}

// The live rating strip and review grid start hidden. .rating-strip { display:flex } would override
// the hidden attribute and leave an empty bar while /api/reviews loads or after it fails.
for (const file of ['home-service-bali.html', 'id/home-service-bali.html']) {
  test(`${file}: hidden rating strip and review grid are not displayed`, () => {
    const css = [...readFileSync(ROOT + file, 'utf8').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
    assert.match(css, /\.rating-strip\[hidden\]\s*,\s*\.hs-reviews\[hidden\]\s*\{\s*display\s*:\s*none\s*;?\s*\}/,
      'needs: .rating-strip[hidden], .hs-reviews[hidden] { display:none; }');
  });
}
