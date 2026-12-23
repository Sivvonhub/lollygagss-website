// Manicure pages (v2.73), built from the pedicure pages: one H1, five Book
// buttons on the services pages' own Fresha links, prices and times equal to
// services.html and the Service JSON-LD, the distance cards equal to the home
// service page's, ten FAQ items equal to the FAQPage JSON-LD, three pictures
// with alt text in the page's language, the manicure WhatsApp line, and a
// review script that puts reviews about nails first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, existsSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const read = (f) => readFileSync(ROOT + f, 'utf8');
const decode = (s) => s
  .replace(/<[^>]+>/g, '')
  .replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();
const rpToInt = (s) => parseInt(s.replace(/\./g, ''), 10);
const ldBlock = (html, type) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map((m) => JSON.parse(m[1])).find((o) => [].concat(o['@type']).includes(type));

const PAGES = [
  {
    lang: 'en', file: 'manicure-kerobokan.html', services: 'services.html', hs: 'home-service-bali.html', pedicure: 'pedicure-kerobokan.html',
    book: 'Book', h1: 'Gel Manicure in Kerobokan',
    title: 'Gel Manicure in Kerobokan, Bali | Rp 195.000 | Lollygagss',
    wa: "Hi Lollygagss Studio, I'd like to book a manicure.",
    // name on this page -> name on the services page, Fresha service
    rows: [['Gel Manicure', 'Gel Manicure', 27443583], ['Cat Eye or Glitter', 'Nail Art: Effects (Cat Eye or Glitter)', 27844050],
      ['Gel Removal', 'Gel Removal', 27443694], ['Hard Gel & Extension Removal', 'Hard Gel & Extension Removal', 27443698],
      ['Express Manicure', 'Express Manicure', 27443577]],
    biab: 'BIAB Manicure (Builder Overlay)', biabLine: 'Rp 325.000, 1 hour 30 minutes',
    alts: {
      'manicure-cat-eye-kerobokan': 'Burgundy cat eye gel manicure on a green leaf at Lollygagss Studio, Kerobokan Bali',
      'manicure-gel-nude-kerobokan': 'Gel manicure in one glossy nude pink at Lollygagss Studio, Kerobokan Bali',
      'manicure-express-kerobokan': 'Natural nails after an Express Manicure with no polish at Lollygagss Studio, Kerobokan Bali',
    },
    note: 'Google&#39;s most relevant reviews. Those that mention nails are shown first.',
    count: '86 Google reviews', aria: 'Rated 5.0 out of 5, 86 Google reviews. See reviews on this page',
  },
  {
    lang: 'id', file: 'id/manicure-kerobokan.html', services: 'id/services.html', hs: 'id/home-service-bali.html', pedicure: 'id/pedicure-kerobokan.html',
    book: 'Pesan', h1: 'Nail Gel dan Manicure di Kerobokan',
    title: 'Nail Gel di Kerobokan, Bali | Rp 195.000 | Lollygagss',
    wa: 'Halo Lollygagss Studio, saya mau pesan manicure.',
    rows: [['Manikur Gel', 'Manikur Gel', 27443583], ['Cat Eye atau Glitter', 'Seni Kuku: Effects (Cat Eye atau Glitter)', 27844050],
      ['Pelepasan Gel', 'Pelepasan Gel', 27443694], ['Pelepasan Hard Gel & Ekstensi', 'Pelepasan Hard Gel & Ekstensi', 27443698],
      ['Express Manicure', 'Express Manicure', 27443577]],
    biab: 'Manikur BIAB (Builder Overlay)', biabLine: 'Rp 325.000, 1 jam 30 menit',
    alts: {
      'manicure-cat-eye-kerobokan': 'Nail gel cat eye burgundy di atas daun hijau di Lollygagss Studio, Kerobokan Bali',
      'manicure-gel-nude-kerobokan': 'Nail gel satu warna nude pink mengilap di Lollygagss Studio, Kerobokan Bali',
      'manicure-express-kerobokan': 'Kuku alami setelah Express Manicure tanpa gel polish di Lollygagss Studio, Kerobokan Bali',
    },
    note: 'Ulasan paling relevan dari Google. Yang menyebut kuku ditampilkan lebih dulu.',
    count: '86 ulasan Google', aria: 'Rating 5.0 dari 5, 86 ulasan Google. Lihat ulasan di halaman ini',
  },
];

// Rows of the services price table: name -> { price, dur, href }
function servicesRows(file) {
  const rows = {};
  for (const tr of read(file).split('<tr>').slice(1)) {
    const name = /class="svc-name">([^<]+)</.exec(tr);
    const price = /class="svc-price"[^>]*data-idr="(\d+)"/.exec(tr);
    const dur = /class="svc-dur">([^<]+)</.exec(tr);
    const href = /class="btn-book-row" href="([^"]+)"/.exec(tr);
    if (name && price) rows[decode(name[1])] = { price: +price[1], dur: dur?.[1].trim(), href: href?.[1] };
  }
  return rows;
}

// Runs the page's own review script with a small fake page and a made-up feed.
// feed: the /api/reviews JSON, or null for a failed request.
async function runReviews(html, feed) {
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((s) => s.includes("fetch('/api/reviews')"));
  assert.equal(script.length, 1, 'one /api/reviews call on the page');
  const make = (tag) => ({
    tag, children: [], attrs: {}, hidden: undefined, textContent: '',
    appendChild(c) { this.children.push(c); return c; },
    setAttribute(k, v) { this.attrs[k] = v; },
  });
  const els = { hsReviews: make('div'), hsRating: make('div'), mnRating: make('div'), hsReviewsNote: make('p') };
  els.hsReviews.hidden = true; els.hsRating.hidden = true; els.hsReviewsNote.hidden = true;
  let calls = 0;
  const fetch = async () => { calls += 1; return { ok: feed !== null, json: async () => feed }; };
  const sandbox = { document: { getElementById: (id) => els[id] ?? null, createElement: make }, fetch };
  sandbox.window = sandbox;
  vm.runInNewContext(script[0], sandbox);
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(calls, 1);
  return {
    ...els,
    names: els.hsReviews.children.map((card) => card.children[0].children.find((c) => c.className === 'hs-review-name').textContent),
  };
}
const review = (author_name, text, rating = 5) => ({ author_name, text, original_text: text, rating });
const LASH = review('Lash', 'My eyelash extensions are perfect, soft and light, and she was so gentle.');
const LASH2 = review('Lash two', 'The gentle lash artist did a wonderful set and I am coming back soon.');
const NAIL1 = review('Nail one', 'I am so happy with my nails, the colour is exactly what I asked for.');
const NAIL2 = review('Nail two', 'Tempatnya bersih dan nyaman, hasil kutek rapi sekali, pasti balik lagi.');
const feedOf = (...reviews) => ({ rating: 5, user_ratings_total: 86, reviews });

for (const P of PAGES) {
  const html = read(P.file);
  const main = html.slice(html.indexOf('<main>'), html.indexOf('</main>'));
  const rows = servicesRows(P.services);

  test(`${P.file}: one H1, title, self canonical and hreflang set`, () => {
    const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)];
    assert.deepEqual(h1s.map((m) => decode(m[1])), [P.h1]);
    assert.ok(html.includes(`<title>${P.title}</title>`));
    const url = (p) => `https://lollygagss.id${p}/manicure-kerobokan`;
    assert.ok(html.includes(`<link rel="canonical" href="${url(P.lang === 'id' ? '/id' : '')}">`));
    for (const [l, p] of [['en', ''], ['id', '/id'], ['x-default', '']]) {
      assert.ok(html.includes(`<link rel="alternate" hreflang="${l}" href="${url(p)}">`), l);
    }
    assert.doesNotMatch(html, /og:image" content="[^"]*manicure/, 'og:image stays the shopfront');
  });

  const items = [...main.matchAll(/<span class="hs-row-name">([^<]+)<\/span><span class="hs-row-time">([^<]+)<\/span>[\s\S]*?<p class="hs-row-price">(?:<span class="mn-add">(\+ ))?<span data-idr="(\d+)">Rp ([\d.]+)<\/span>(?:<\/span>)?<a class="btn-book-row" href="([^"]+)" target="_blank" rel="noopener">([^<]+)<\/a>/g)];

  test(`${P.file}: five Book buttons, each on the Fresha link ${P.services} uses`, () => {
    assert.equal(items.length, 5);
    assert.equal((main.match(/class="btn-book-row"/g) || []).length, 5);
    items.forEach(([, name, , , , , href, label], i) => {
      const [here, there, sv] = P.rows[i];
      assert.equal(decode(name), here);
      assert.equal(href, rows[there].href, `${here} link`);
      assert.ok(href.includes(`offerItems=sv%3A${sv}&`), `${here} service`);
      assert.equal(label, P.book);
    });
  });

  test(`${P.file}: prices and times equal ${P.services} and the Service JSON-LD`, () => {
    const ld = ldBlock(html, 'Service');
    assert.equal(ld.serviceType, 'Manicure');
    const offers = ld.hasOfferCatalog.itemListElement;
    assert.deepEqual(offers.map((o) => o.itemOffered.name), P.rows.map((r) => r[0]));
    items.forEach(([, , time, plus, idr, shown], i) => {
      const there = rows[P.rows[i][1]];
      assert.equal(+idr, rpToInt(shown));
      assert.equal(+idr, there.price, `${P.rows[i][0]}: price`);
      assert.equal(time, there.dur, `${P.rows[i][0]}: time`);
      assert.equal(+idr, +offers[i].price, `${P.rows[i][0]}: offer`);
      assert.equal(!!plus, i === 1, 'only the cat eye row reads "+ "');
    });
    assert.equal(rows[P.biab].price, 325000);
    assert.equal(rows[P.biab].dur, '1h 30m');
    assert.ok(decode(main).includes(P.biabLine));
  });

  test(`${P.file}: every price in a price element has data-idr showing its own amount`, () => {
    const priced = [...main.matchAll(/data-idr="(\d+)">Rp ([\d.]+)</g)];
    // hero fact 1, caption 3, menu 5, compare cards 2, band fees 2, band minimums 2
    assert.equal(priced.length, 15);
    for (const [, idr, shown] of priced) assert.equal(+idr, rpToInt(shown));
    // FAQ answers and the Good to Know texts keep their prices in the sentence, as on the pedicure page.
    const rest = main.replace(/<div class="faq-a">[\s\S]*?<\/div>/g, '').replace(/<p class="hs-who-t">[\s\S]*?<\/p>/g, '');
    assert.equal((rest.match(/Rp [\d.]+/g) || []).length, priced.length);
  });

  test(`${P.file}: distance cards are the ones on ${P.hs}`, () => {
    const bands = (s) => /\n {2}<div class="hs-bands">\n[\s\S]*?\n {2}<\/div>\n/.exec(s)[0];
    assert.equal(bands(main), bands(read(P.hs)));
  });

  test(`${P.file}: every jump button opens a section on the page`, () => {
    const row = /<div class="jump-row">([\s\S]*?)<\/div>/.exec(main);
    const ids = [...row[1].matchAll(/<a href="#([^"]+)">/g)].map((m) => m[1]);
    assert.deepEqual(ids, ['prices', 'gel-or-biab', 'good-to-know', 'home-service', 'reviews', 'questions']);
    for (const id of ids) assert.equal(html.split(` id="${id}"`).length - 1, 1, `one #${id}`);
  });

  test(`${P.file}: FAQPage JSON-LD equals the visible questions (ten, first open)`, () => {
    const ld = ldBlock(html, 'FAQPage');
    const visible = [...main.matchAll(/<details class="faq-item"( open)?>\s*<summary><h3 class="faq-q">([\s\S]*?)<\/h3><\/summary>\s*<div class="faq-a">([\s\S]*?)<\/div>\s*<\/details>/g)];
    assert.equal(visible.length, 10);
    assert.deepEqual(visible.map((m) => !!m[1]), [true, ...Array(9).fill(false)], 'only the first is open');
    assert.deepEqual(visible.map((m) => [decode(m[2]), decode(m[3])]), ld.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]));
  });

  test(`${P.file}: BeautySalon JSON-LD is the pedicure page's`, () => {
    assert.deepEqual(ldBlock(html, 'BeautySalon'), ldBlock(read(P.pedicure), 'BeautySalon'));
  });

  test(`${P.file}: three pictures with alt text in the page's language, every file present`, () => {
    const imgs = [...main.matchAll(/<img class="[^"]*" src="\/images\/services\/([a-z-]+)-(?:737|800)w\.jpg"[\s\S]*?alt="([^"]*)"\s+([^>]*)>/g)];
    assert.deepEqual(Object.fromEntries(imgs.map((m) => [m[1], m[2]])), P.alts);
    assert.equal((main.match(/<img /g) || []).length, 3);
    imgs.forEach(([, , , rest], i) => {
      if (i === 0) { assert.match(rest, /fetchpriority="high"/); assert.doesNotMatch(rest, /loading=/); }
      else assert.match(rest, /loading="lazy"/);
    });
    const refs = new Set([...main.matchAll(/\/images\/services\/manicure-[a-z-]+-\d+w\.(?:jpg|webp|avif)/g)].map((m) => m[0]));
    assert.equal(refs.size, 33, 'hero 3 widths, cards 4 widths each, 3 formats');
    for (const r of refs) assert.ok(existsSync(ROOT + r.slice(1)), `${r} is missing`);
  });

  test(`${P.file}: four WhatsApp links carry the manicure line, one the home service line`, () => {
    const texts = [...html.matchAll(/href="(https:\/\/wa\.me\/6285121950351\?text=[^"]+)"/g)].map((m) => new URL(m[1]).searchParams.get('text'));
    assert.equal(texts.length, 5);
    assert.equal(texts.filter((t) => t === P.wa).length, 4);
    const other = texts.find((t) => t !== P.wa);
    assert.ok(read(P.pedicure).includes(encodeURIComponent(other).replace(/'/g, '%27')), 'home service line as on the pedicure page');
  });

  test(`${P.file}: rating line is empty in the HTML, no typed rating or count, no em dash`, () => {
    assert.ok(main.includes('<div class="mn-rating" id="mnRating"></div>'));
    assert.doesNotMatch(main, /\b5[.,]0\b|\d+ (?:Google reviews|reviews|ulasan)|★/);
    assert.ok(!html.includes('—'), 'no em dash');
    // v2.75: the line under the review cards says how they are chosen. It starts hidden and has no rating or count in it.
    assert.ok(main.includes(`<p class="hs-under" id="hsReviewsNote" hidden>${P.note}</p>`), 'the note under the reviews');
  });

  test(`${P.file}: reviews that mention nails come first, others fill the gap`, async () => {
    assert.deepEqual((await runReviews(html, feedOf(LASH, NAIL1, NAIL2))).names, ['Nail one', 'Nail two']);
    assert.deepEqual((await runReviews(html, feedOf(LASH, LASH2, NAIL1))).names, ['Nail one', 'Lash']);
    assert.deepEqual((await runReviews(html, feedOf(LASH, LASH2))).names, ['Lash', 'Lash two'], '"gentle" is not "gel"');
    const low = review('Low', NAIL1.text, 3);
    const short = review('Short', 'Great nails');
    assert.deepEqual((await runReviews(html, feedOf(low, short, LASH, NAIL2))).names, ['Nail two', 'Lash'], 'rating 4 or more, over 40 characters');
    for (const word of ['Nail', 'nails', 'MANICURE', 'manikur', 'BIAB', 'kukunya', 'kutek', 'gel']) {
      const r = review('Word', `Everything about this ${word} visit was lovely and I will be back soon.`);
      assert.equal((await runReviews(html, feedOf(LASH, r))).names[0], 'Word', word);
    }
  });

  test(`${P.file}: rating line reads the live feed`, async () => {
    const { mnRating, hsRating, hsReviews, hsReviewsNote } = await runReviews(html, feedOf(LASH, NAIL1));
    assert.equal(mnRating.children.length, 1);
    const a = mnRating.children[0];
    assert.equal(a.href, '#reviews');
    assert.equal(a.attrs['aria-label'], P.aria);
    assert.deepEqual(a.children.map((c) => c.textContent), ['★★★★★', '5.0', P.count]);
    assert.equal(a.children[0].attrs['aria-hidden'], 'true');
    assert.equal(hsRating.hidden, false);
    assert.equal(hsReviews.hidden, false);
    assert.equal(hsReviewsNote.hidden, false, 'the note shows with the reviews');
  });

  test(`${P.file}: an empty or failed feed shows nothing`, async () => {
    for (const feed of [feedOf(), { rating: 0, user_ratings_total: 0, reviews: [] }, { error: 'x' }, null]) {
      const { mnRating, hsRating, hsReviews, hsReviewsNote } = await runReviews(html, feed);
      assert.equal(mnRating.children.length, 0);
      assert.equal(hsReviews.children.length, 0);
      assert.equal(hsRating.hidden, true);
      assert.equal(hsReviews.hidden, true);
      assert.equal(hsReviewsNote.hidden, true, 'no note without reviews');
    }
  });
}

// v2.73: the in-text links to the manicure pages.
test('services and BIAB pages link to the manicure page in their own language', () => {
  for (const [file, link] of [
    ['services.html', 'href="/manicure-kerobokan">Gel manicure in Kerobokan: prices and what to know →</a>'],
    ['id/services.html', 'href="/id/manicure-kerobokan">Nail gel di Kerobokan: harga dan penjelasan →</a>'],
    // v2.78: on the rebuilt BIAB pages the link is in the "Choose a Gel Manicure" card.
    ['biab-manicure-kerobokan.html', '<a class="journal-card-link" href="/manicure-kerobokan">See the manicure page</a>'],
    ['id/biab-manicure-kerobokan.html', '<a class="journal-card-link" href="/id/manicure-kerobokan">Lihat halaman manicure</a>'],
  ]) assert.equal(read(file).split(link).length - 1, 1, file);
});
