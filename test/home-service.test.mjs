// Home service pages (PR #85): every price and time shown must equal the same
// service on services.html / id/services.html, the receipts must add up,
// and the FAQPage JSON-LD must equal the visible questions and answers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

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
    menuLinks: [['BIAB Manicure', '/biab-manicure-kerobokan'], ['Nail art', '/nail-art-kerobokan'],
      ['Express Pedicure', '/pedicure-kerobokan'], ['Classic Lashes', '/lash-extensions-kerobokan']],
    lang: 'en', file: 'home-service-bali.html', services: 'services.html',
    alias: { 'BIAB Manicure': 'BIAB Manicure (Builder Overlay)' },
    nailArt: /^(?:Effects \(Cat Eye or Glitter\)|Simple|Detailed|Advanced)$/, nailArtRow: 'Nail art, added to any gel service', from: 'from ', to: ' to ',
    notes: [', dry', ', on sets we applied'],
    travel: ['Home Service (within 5 km)', 'Home Service Extended (5–10 km)'],
    travelLine: /^Travel fee/, plural: { 'Gel Manicures': 'Gel Manicure', 'Express Gel Pedicures': 'Express Gel Pedicure' },
    removed: ['Example Visits', 'Prices at Home', 'Rp 445.000', 'Plus travel', 'When We Visit', 'Where We Go'],
    pricePhrase: (n) => new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' is Rp ([\\d.]+)', 'g'),
    timePhrase: (n) => new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' (?:takes? )?about (\\d+) hours?(?: (\\d+) minutes)?', 'g'),
  },
  {
    menuLinks: [['Manikur BIAB', '/id/biab-manicure-kerobokan'], ['Nail art', '/id/nail-art-kerobokan'],
      ['Express Pedicure', '/id/pedicure-kerobokan'], ['Bulu Mata Classic', '/id/lash-extensions-kerobokan']],
    lang: 'id', file: 'id/home-service-bali.html', services: 'id/services.html',
    alias: { 'Manikur BIAB': 'Manikur BIAB (Builder Overlay)' },
    nailArt: /^(?:Effects \(Cat Eye atau Glitter\)|Sederhana|Detail|Lanjutan)$/, nailArtRow: 'Nail art, ditambahkan ke layanan gel apa pun', from: 'mulai ', to: ' sampai ',
    notes: [', kering', ', untuk set yang kami pasang'],
    travel: ['Layanan ke Rumah (dalam 5 km)', 'Layanan ke Rumah Jarak Jauh (5–10 km)'],
    travelLine: /^Biaya transport/, plural: {},
    removed: ['Contoh Kunjungan', 'Harga di Rumah', 'Rp 445.000', 'Ditambah biaya transport', 'Jam Kunjungan', 'Area Layanan'],
    pricePhrase: (n) => new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' Rp ([\\d.]+)', 'g'),
    timePhrase: (n) => new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' sekitar (\\d+) jam(?: (\\d+) menit)?', 'g'),
  },
];

// Every element carrying data-idr must show that same amount as "Rp n.nnn".
const idrSpans = (s) => [...s.matchAll(/data-idr="(\d+)">Rp ([\d.]+)</g)].map((m) => [+m[1], rpToInt(m[2])]);
const between = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, `marker ${a}`); return s.slice(i, s.indexOf(b, i)); };

for (const P of PAGES) {
  const html = read(P.file);
  const rows = servicesRows(P.services);
  const row = (n) => {
    const r = rows[P.alias[n] || n];
    assert.ok(r, `${P.file}: "${n}" not found on ${P.services}`);
    return r;
  };
  const main = html.slice(html.indexOf('<main>'), html.indexOf('</main>'));
  const text = decode(main);
  const fee = P.travel.map((n) => rows[n].price);

  test(`${P.file}: menu card rows equal ${P.services}`, () => {
    const menu = between(main, '<div class="hs-menu">', '<p class="hs-under">');
    const items = [...menu.matchAll(/<span class="hs-row-name">((?:<a href="[^"]+">)?[^<]+(?:<\/a>[^<]*)?)<\/span><span class="hs-row-time">([^<]+)<\/span><\/p><p class="hs-row-price">([^<]*)<span data-idr="(\d+)">Rp ([\d.]+)<\/span><\/p>/g)];
    assert.equal(items.length, (menu.match(/class="hs-row"/g) || []).length, 'every row parsed');
    assert.equal(items.length, 13, 'thirteen menu rows');
    for (const [, rawName, rawTime, pre, idr, shown] of items) {
      const name = decode(rawName);
      let dur = rawTime;
      for (const n of P.notes) dur = dur.replace(n, '');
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

  test(`${P.file}: two band cards show the travel fees and minimums, the third sends people to the studio`, () => {
    const cards = [...main.matchAll(/<div class="hs-band hs-band-(\w+)">([\s\S]*?)<\/div>/g)];
    assert.deepEqual(cards.map((c) => c[1]), ['1', '2', 'out']);
    assert.equal(fee.length, 2, 'two travel rows');
    cards.slice(0, 2).forEach(([, n, body], i) => {
      const f = /<p class="hs-band-fee"><span data-idr="(\d+)">Rp ([\d.]+)<\/span><\/p>/.exec(body);
      assert.ok(f, `band ${n} fee`);
      assert.equal(+f[1], fee[i], `band ${n} fee equals ${P.travel[i]}`);
      assert.equal(rpToInt(f[2]), fee[i]);
      const min = /<p class="hs-band-min">[^<]*<span data-idr="(\d+)">Rp ([\d.]+)<\/span>/.exec(body);
      assert.ok(min, `band ${n} minimum`);
      assert.equal(+min[1], 400000, `band ${n} minimum`);
      assert.equal(rpToInt(min[2]), +min[1]);
    });
    assert.doesNotMatch(cards[2][2], /Rp|data-idr/, 'no price on the third card');
  });

  test(`${P.file}: four menu names link to their service pages`, () => {
    const menu = between(main, '<div class="hs-menu">', '<p class="hs-under">');
    assert.deepEqual([...menu.matchAll(/<span class="hs-row-name"><a href="([^"]+)">([^<]+)<\/a>/g)].map((m) => [m[2], m[1]]), P.menuLinks);
  });

  test(`${P.file}: every jump button opens a section on the page`, () => {
    const row = /<div class="jump-row">([\s\S]*?)<\/div>/.exec(main);
    const ids = [...row[1].matchAll(/<a href="#([^"]+)">/g)].map((m) => m[1]);
    assert.deepEqual(ids, ['services', 'pricing', 'how-to-book', 'who-comes', 'reviews', 'questions']);
    for (const id of ids) assert.equal(html.split(` id="${id}"`).length - 1, 1, `one #${id}`);
  });

  test(`${P.file}: receipts add up and each line equals ${P.services}`, () => {
    const receipts = [...main.matchAll(/<div class="hs-receipt">([\s\S]*?)<\/div>/g)].map((m) => m[1]);
    assert.equal(receipts.length, 2);
    const feeIdx = [0, 1]; // 4 km is within 5 km; 7 km is 5 to 10 km
    receipts.forEach((r, i) => {
      const lines = [...r.matchAll(/<span class="hs-receipt-name">([^<]+)<\/span><span class="hs-receipt-amt"><span data-idr="(\d+)">Rp ([\d.]+)<\/span><\/span>/g)]
        .map((m) => ({ name: decode(m[1]), idr: +m[2], shown: rpToInt(m[3]) }));
      assert.equal(lines.length, 3, `receipt ${i + 1}: three lines`);
      for (const l of lines) {
        assert.equal(l.idr, l.shown, `${l.name}: data-idr matches`);
        if (P.travelLine.test(l.name)) { assert.equal(l.idr, fee[feeIdx[i]], `receipt ${i + 1} travel fee`); continue; }
        const m = /^(\d+) (.+)$/.exec(l.name);
        const qty = m ? +m[1] : 1;
        const svc = m ? (P.plural[m[2]] || m[2]) : l.name;
        assert.equal(l.idr, qty * row(svc).price, `${l.name}: ${qty} x ${svc}`);
      }
      const t = /<p class="hs-receipt-total">[\s\S]*?<span data-idr="(\d+)">Rp ([\d.]+)<\/span>/.exec(r);
      assert.ok(t, `receipt ${i + 1} total`);
      const sum = lines.reduce((s, l) => s + l.idr, 0);
      assert.equal(+t[1], sum, `receipt ${i + 1}: lines add up to the total`);
      assert.equal(rpToInt(t[2]), sum);
    });
  });

  test(`${P.file}: every data-idr shows its own amount, and prices in running text match`, () => {
    const spans = idrSpans(main);
    assert.equal(spans.length, 26, 'hero 1, menu 13, band cards 4, receipts 8');
    for (const [idr, shown] of spans) assert.equal(idr, shown);
    // Running text only: the menu, band and receipt markup is checked above.
    const prose = decode(main.replace(/<div class="hs-menu">[\s\S]*?<p class="hs-under">/, '<p class="hs-under">')
      .replace(/<div class="hs-bands">[\s\S]*?<p class="hs-under">/, '<p class="hs-under">'));
    // Longest names first, then masked, so "Gel Pedicure" never matches inside "Express Gel Pedicure".
    let checked = 0, work = prose;
    for (const name of Object.keys(rows).sort((a, b) => b.length - a.length)) {
      for (const m of work.matchAll(P.pricePhrase(name))) { assert.equal(rpToInt(m[1]), rows[name].price, `${name} price in text`); checked++; }
      for (const m of work.matchAll(P.timePhrase(name))) {
        assert.equal(+m[1] * 60 + (m[2] ? +m[2] : 0), minutes(rows[name].dur), `${name} time in text`); checked++;
      }
      work = work.split(name).join('#'.repeat(name.length));
    }
    assert.ok(checked >= 6, `prices and times in the text were found (${checked})`);
  });

  test(`${P.file}: FAQPage JSON-LD equals the visible FAQ (details markup, 15 items)`, () => {
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    const faq = blocks.find((b) => b['@type'] === 'FAQPage');
    assert.ok(faq, 'FAQPage block');
    const visible = [...html.matchAll(/<details class="faq-item"( open)?>\s*<summary><h3 class="faq-q">([\s\S]*?)<\/h3><\/summary>\s*<div class="faq-a">([\s\S]*?)<\/div>\s*<\/details>/g)]
      .map((m) => [decode(m[2]), decode(m[3])]);
    assert.equal(visible.length, 15, 'fifteen questions (v2.75: three that repeated the Who Comes cards were cut)');
    assert.equal((html.match(/class="faq-item"/g) || []).length, 15, 'every FAQ item parsed');
    assert.equal((html.match(/<details class="faq-item" open>/g) || []).length, 1, 'only the first question is open');
    assert.ok(/<details class="faq-item" open>/.test(html.slice(0, html.indexOf('<details class="faq-item">'))), 'the open one is first');
    assert.equal(faq.mainEntity.length, 15);
    assert.deepEqual(faq.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]), visible);
  });

  test(`${P.file}: removed sections stay removed`, () => {
    for (const s of P.removed) assert.ok(!text.includes(s), `"${s}" is not on the page`);
    assert.ok(!/Rp 420\.000|Rp 840\.000/.test(text), 'old example totals gone');
  });

  test(`${P.file}: no typed rating or review`, () => {
    assert.ok(!/5\.0 (on|di) Google/.test(html), 'no typed 5.0');
    assert.ok(!/"(Review|AggregateRating)"/.test(html), 'no Review or AggregateRating JSON-LD');
    assert.ok(!/—/.test(text), 'no em dash in the copy');
  });

  test(`${P.file}: every home service image it uses exists`, () => {
    for (const m of html.matchAll(/\/images\/[^\s"',)]+\.(?:jpg|webp|avif)/g)) {
      assert.ok(existsSync(ROOT + m[0].slice(1)), `${m[0]} exists`);
    }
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
