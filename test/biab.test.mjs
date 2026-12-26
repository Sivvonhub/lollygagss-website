// BIAB manicure pages (v2.78), rebuilt in the manicure pages' layout: one H1,
// seven Book buttons on the services pages' own Fresha links, prices and times
// equal to services.html and the Service JSON-LD, the distance cards equal to
// the home service page's, eleven FAQ items equal to the FAQPage JSON-LD with the
// approved "What is included" question first, three studio pictures (none of
// the old bottle photos), the page's own WhatsApp lines, no rebalance wording
// while the menu has no infill service, and no link to the BIAB journal article.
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
    lang: 'en', file: 'biab-manicure-kerobokan.html', path: '/biab-manicure-kerobokan', services: 'services.html', hs: 'home-service-bali.html',
    book: 'Book', from: 'from ', h1: 'BIAB Manicure in Kerobokan',
    title: 'BIAB Manicure in Kerobokan, Bali | Rp 325.000 | Lollygagss',
    waHero: 'Hi Lollygagss Studio, I have a question about BIAB.',
    waHome: "Hi Lollygagss Studio, I'd like to ask about home service.",
    waBook: "Hi Lollygagss Studio, I'd like to book a BIAB manicure.",
    cards: ['BIAB Manicure', 'Nail Art on BIAB'],
    // [name on the page, name on the services page, "from" price]
    rows: [
      ['BIAB Manicure (Builder Overlay)', 'BIAB Manicure (Builder Overlay)', false],
      ['Gel Removal', 'Gel Removal', false],
      ['Hard Gel & Extension Removal', 'Hard Gel & Extension Removal', false],
      ['Effects (Cat Eye or Glitter)', 'Effects (Cat Eye or Glitter)', false],
      ['Simple', 'Simple', true],
      ['Detailed', 'Detailed', true],
      ['Advanced', 'Advanced', true],
    ],
    first: ['What is included in a BIAB manicure?', 'A dry manicure and cuticle care, then a builder gel overlay that strengthens your own nails, in the colour of your choice or left clear. Allow 1 hour 30 minutes. It is Rp 325.000. Nail art and removal are extra.'],
    lasts: ['How long does BIAB last?', 'Three to four weeks for most clients.'],
    manicure: '<a class="journal-card-link" href="/manicure-kerobokan">See the manicure page</a>',
    extensions: '<a href="/nail-salon-kerobokan#prices">See extension prices</a>',
    art: '<a class="journal-card-link" href="/nail-art-kerobokan">See the nail art page</a>',
    alts: {
      'biab-natural-hand-kerobokan': 'BIAB builder gel in a natural shade at Lollygagss Studio, Kerobokan Bali',
      'biab-natural-close-up-kerobokan': 'Close-up of BIAB builder gel in a natural milky shade at Lollygagss Studio, Kerobokan Bali',
      'biab-cat-eye-nail-art-kerobokan': 'Pink and holographic cat eye nail art over BIAB at Lollygagss Studio, Kerobokan Bali',
    },
    note: 'Google&#39;s most relevant reviews. Those that mention nails are shown first.',
    count: '86 Google reviews', aria: 'Rated 5.0 out of 5, 86 Google reviews. See reviews on this page',
  },
  {
    lang: 'id', file: 'id/biab-manicure-kerobokan.html', path: '/id/biab-manicure-kerobokan', services: 'id/services.html', hs: 'id/home-service-bali.html',
    book: 'Pesan', from: 'mulai ', h1: 'Manikur BIAB di Kerobokan',
    title: 'Manikur BIAB di Kerobokan, Bali | Rp 325.000 | Lollygagss',
    waHero: 'Halo Lollygagss Studio, saya mau tanya tentang BIAB.',
    waHome: 'Halo Lollygagss Studio, saya mau tanya tentang layanan ke rumah.',
    waBook: 'Halo Lollygagss Studio, saya mau booking manikur BIAB.',
    cards: ['Manikur BIAB', 'Nail Art di Atas BIAB'],
    rows: [
      ['Manikur BIAB (Builder Overlay)', 'Manikur BIAB (Builder Overlay)', false],
      ['Pelepasan Gel', 'Pelepasan Gel', false],
      ['Pelepasan Hard Gel & Ekstensi', 'Pelepasan Hard Gel & Ekstensi', false],
      ['Effects (Cat Eye atau Glitter)', 'Effects (Cat Eye atau Glitter)', false],
      ['Sederhana', 'Sederhana', true],
      ['Detail', 'Detail', true],
      ['Lanjutan', 'Lanjutan', true],
    ],
    first: ['Apa yang termasuk dalam Manikur BIAB?', 'Manikur kering dan perawatan kutikula, lalu lapisan builder gel penguat di atas kuku asli, dengan warna pilihan Anda atau dibiarkan bening. Lamanya 1 jam 30 menit. Harganya Rp 325.000. Nail art dan pelepasan dikenakan biaya terpisah.'],
    lasts: ['Berapa lama BIAB bertahan?', 'Tiga sampai empat minggu untuk kebanyakan klien.'],
    manicure: '<a class="journal-card-link" href="/id/manicure-kerobokan">Lihat halaman manicure</a>',
    extensions: '<a href="/id/salon-kuku-kerobokan#prices">Lihat harga ekstensi</a>',
    art: '<a class="journal-card-link" href="/id/nail-art-kerobokan">Lihat halaman nail art</a>',
    alts: {
      'biab-natural-hand-kerobokan': 'BIAB builder gel warna natural di Lollygagss Studio, Kerobokan Bali',
      'biab-natural-close-up-kerobokan': 'Tampak dekat BIAB builder gel warna natural di Lollygagss Studio, Kerobokan Bali',
      'biab-cat-eye-nail-art-kerobokan': 'Nail art cat eye pink dan holografik di atas BIAB di Lollygagss Studio, Kerobokan Bali',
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
const NAIL1 = review('Nail one', 'I am so happy with my nails, the colour is exactly what I asked for.');
const NAIL2 = review('Nail two', 'Tempatnya bersih dan nyaman, hasil kutek rapi sekali, pasti balik lagi.');
const BIAB = review('Builder', 'My BIAB has lasted four weeks with no lifting at all, so impressed with it.');
const LASH = review('Lash', 'My eyelash extensions are perfect, soft and light, and she was so gentle.');
const OTHER = review('Other', 'Lovely quiet place with friendly people and very fair prices for the area.');
const feedOf = (...reviews) => ({ rating: 5, user_ratings_total: 86, reviews });

for (const P of PAGES) {
  const html = read(P.file);
  const main = html.slice(html.indexOf('<main>'), html.indexOf('</main>'));
  const rows = servicesRows(P.services);

  test(`${P.file}: one H1, the page's own title, canonical and hreflang set`, () => {
    const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)];
    assert.deepEqual(h1s.map((m) => decode(m[1])), [P.h1]);
    assert.ok(html.includes(`<title>${P.title}</title>`));
    assert.ok(html.includes(`<link rel="canonical" href="https://lollygagss.id${P.path}">`));
    for (const [l, p] of [['en', ''], ['id', '/id'], ['x-default', '']]) {
      assert.ok(html.includes(`<link rel="alternate" hreflang="${l}" href="https://lollygagss.id${p}/biab-manicure-kerobokan">`), l);
    }
    assert.match(html, /og:image" content="https:\/\/lollygagss\.id\/images\/og\/biab-manicure-kerobokan-1200x630\.jpg"/);
    const twin = P.lang === 'en' ? '/id/biab-manicure-kerobokan' : '/biab-manicure-kerobokan';
    assert.ok(html.includes(`<a class="lang-btn" href="${twin}"`), 'language button opens the twin page');
  });

  const items = [...main.matchAll(/<span class="hs-row-name">([^<]+)<\/span><span class="hs-row-time">([^<]+)<\/span>(?:<span class="pd-row-desc">[^<]*<\/span>)?<\/p><p class="hs-row-price">(?:<span>(from |mulai ))?<span data-idr="(\d+)">Rp ([\d.]+)<\/span>(?:<\/span>)?<a class="btn-book-row" href="([^"]+)" target="_blank" rel="noopener">([^<]+)<\/a>/g)];

  test(`${P.file}: two cards and seven Book buttons, each on the Fresha link ${P.services} uses`, () => {
    assert.deepEqual([...main.matchAll(/<h3 class="hs-menu-title">([^<]+)<\/h3>/g)].map((m) => m[1]), P.cards);
    assert.equal(items.length, 7);
    assert.equal((main.match(/class="btn-book-row"/g) || []).length, 7);
    items.forEach(([, name, , , , , href, label], i) => {
      assert.equal(decode(name), P.rows[i][0]);
      assert.equal(href, rows[P.rows[i][1]].href, `${P.rows[i][0]} link`);
      assert.equal(label, P.book);
    });
    // The hero button books the BIAB Manicure itself.
    const hero = /<a class="btn-primary" href="([^"]+)"/.exec(main)[1];
    assert.equal(hero, rows[P.rows[0][1]].href);
  });

  test(`${P.file}: prices and times equal ${P.services} and the Service JSON-LD`, () => {
    const offers = ldBlock(html, 'Service').hasOfferCatalog.itemListElement;
    // v2.84: the services page rows dropped the "Nail Art:" prefix; the Service JSON-LD keeps it.
    const artPrefix = P.lang === 'en' ? 'Nail Art: ' : 'Seni Kuku: ';
    const ldName = (n) => (/^(?:Effects \(Cat Eye (?:or|atau) Glitter\)|Simple|Detailed|Advanced|Sederhana|Detail|Lanjutan)$/.test(n) ? artPrefix + n : n);
    assert.deepEqual(offers.map((o) => o.itemOffered.name), P.rows.map((r) => ldName(r[1])));
    items.forEach(([, , time, from, idr, shown], i) => {
      const there = rows[P.rows[i][1]];
      assert.equal(+idr, rpToInt(shown));
      assert.equal(+idr, there.price, `${P.rows[i][0]}: price`);
      assert.equal(time, there.dur, `${P.rows[i][0]}: time`);
      assert.equal(+idr, +offers[i].price, `${P.rows[i][0]}: offer`);
      assert.equal(from ?? '', P.rows[i][2] ? P.from : '', `${P.rows[i][0]}: only the three hand-painted nail art rows are "from" prices`);
    });
    assert.equal(rows[P.rows[0][1]].price, 325000);
  });

  test(`${P.file}: every price in a price element has data-idr showing its own amount`, () => {
    const priced = [...main.matchAll(/data-idr="(\d+)">Rp ([\d.]+)</g)];
    // hero fact 1, caption 1, price rows 7, compare cards 2, band fees 2, band minimums 2
    assert.equal(priced.length, 15);
    for (const [, idr, shown] of priced) assert.equal(+idr, rpToInt(shown));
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
    assert.deepEqual(ids, ['prices', 'which', 'good-to-know', 'home-service', 'reviews', 'questions']);
    for (const id of ids) assert.equal(html.split(` id="${id}"`).length - 1, 1, `one #${id}`);
  });

  test(`${P.file}: FAQPage JSON-LD equals the visible questions (eleven, the approved one first and open)`, () => {
    const ld = ldBlock(html, 'FAQPage');
    const visible = [...main.matchAll(/<details class="faq-item"( open)?>\s*<summary><h3 class="faq-q">([\s\S]*?)<\/h3><\/summary>\s*<div class="faq-a">([\s\S]*?)<\/div>\s*<\/details>/g)];
    assert.equal(visible.length, 11);
    assert.deepEqual(visible.map((m) => !!m[1]), [true, ...Array(10).fill(false)], 'only the first is open');
    const qa = visible.map((m) => [decode(m[2]), decode(m[3])]);
    assert.deepEqual(qa, ld.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]));
    assert.deepEqual(qa[0], P.first, 'the question approved on 23 Dec, word for word');
    assert.deepEqual(qa[2], P.lasts);
  });

  test(`${P.file}: no rebalance or infill wording while the menu has no BIAB infill`, () => {
    assert.doesNotMatch(decode(html.slice(0, html.indexOf('</main>'))), /rebalanc|infill|filed back|soaked off|penyeimbangan|isi ulang|dikikir|direndam/i);
  });

  test(`${P.file}: links to the manicure, nail salon and nail art pages, none to the BIAB article`, () => {
    for (const link of [P.manicure, P.extensions, P.art]) assert.equal(main.split(link).length - 1, 1, link);
    assert.ok(!main.includes('/journal/biab-bali'));
  });

  test(`${P.file}: three studio pictures with alt text in the page's language, every file present`, () => {
    const imgs = [...main.matchAll(/<img class="[^"]*" src="\/images\/services\/([a-z-]+?)(?:-\d+w)?\.jpg"[\s\S]*?alt="([^"]*)"\s+([^>]*)>/g)];
    assert.deepEqual(Object.fromEntries(imgs.map((m) => [m[1], m[2]])), P.alts);
    assert.equal((main.match(/<img /g) || []).length, 3);
    imgs.forEach(([, , , rest], i) => {
      if (i === 0) { assert.match(rest, /fetchpriority="high"/); assert.doesNotMatch(rest, /loading=/); }
      else assert.match(rest, /loading="lazy"/);
    });
    const refs = new Set([...main.matchAll(/\/images\/services\/[a-z-]+(?:-\d+w)?\.(?:jpg|webp|avif)/g)].map((m) => m[0]));
    assert.equal(refs.size, (3 + 4 + 4) * 3, 'the hero at 3 widths and two cards at 4, in 3 formats');
    for (const r of refs) assert.ok(existsSync(ROOT + r.slice(1)), `${r} is missing`);
    // The photos that show a gel brand the studio does not use are off the page (the preloads too).
    assert.doesNotMatch(html, /biab-versus-gel-manicure|gel-bottle-nail-art/);
    assert.doesNotMatch(main, /images\/(?:gbp|gallery)\//, 'pictures come from images/services');
  });

  test(`${P.file}: the hero picture is preloaded once, as AVIF, at the sizes the picture itself uses`, () => {
    const pre = [...html.matchAll(/<link rel="preload" as="image"[^>]*?href="([^"]+)"[^>]*?imagesizes="([^"]+)"/g)];
    const hero = /<img class="lp-hero-img hs-portrait" src="([^"]+)"[\s\S]*?sizes="([^"]+)"/.exec(main);
    // One format only: a second (WebP) preload made browsers download the hero twice.
    assert.doesNotMatch(html, /<link rel="preload" as="image" type="image\/webp"/);
    assert.match(html, /<link rel="preload" as="image" type="image\/avif"/);
    assert.deepEqual(pre.map((m) => [m[1], m[2]]), [[hero[1], hero[2]]]);
  });

  test(`${P.file}: the page's own WhatsApp lines, plus the home service line`, () => {
    const texts = [...html.matchAll(/href="(https:\/\/wa\.me\/6285121950351\?text=[^"]+)"/g)].map((m) => new URL(m[1]).searchParams.get('text'));
    // hero, home service band, closing panel, phone bar, floating button
    assert.deepEqual(texts, [P.waHero, P.waHome, P.waBook, P.waBook, P.waBook]);
  });

  test(`${P.file}: wording rules`, () => {
    const text = decode(main);
    assert.doesNotMatch(text, /\bLina\b|\bI'm\b|\bI own\b|so I can|supaya saya/, 'the page speaks as "we"');
    assert.doesNotMatch(text, /shellac|acrylic|akrilik|polygel|lash lift|master technician|15 km|Style Lashes/i);
    if (P.lang === 'id') assert.doesNotMatch(text, /technician|villa\b|\bkamu\b/i, 'teknisi, vila and Anda');
    assert.ok(!html.includes('—'), 'no em dash');
  });

  test(`${P.file}: rating line is empty in the HTML, no typed rating or count`, () => {
    assert.ok(main.includes('<div class="mn-rating" id="mnRating"></div>'));
    assert.doesNotMatch(main, /\b5[.,]0\b|\d+ (?:Google reviews|reviews|ulasan)|★/);
    assert.ok(main.includes(`<p class="hs-under" id="hsReviewsNote" hidden>${P.note}</p>`), 'the note under the reviews');
  });

  test(`${P.file}: reviews that mention nails come first, others fill the gap`, async () => {
    assert.deepEqual((await runReviews(html, feedOf(LASH, NAIL1, BIAB))).names, ['Nail one', 'Builder']);
    assert.deepEqual((await runReviews(html, feedOf(LASH, OTHER, NAIL2))).names, ['Nail two', 'Lash']);
    assert.deepEqual((await runReviews(html, feedOf(LASH, OTHER))).names, ['Lash', 'Other']);
    const low = review('Low', NAIL1.text, 3);
    assert.deepEqual((await runReviews(html, feedOf(low, OTHER, BIAB))).names, ['Builder', 'Other'], 'rating 4 or more');
  });

  test(`${P.file}: rating line reads the live feed`, async () => {
    const { mnRating, hsRating, hsReviews, hsReviewsNote } = await runReviews(html, feedOf(NAIL1, BIAB));
    assert.equal(mnRating.children.length, 1);
    const a = mnRating.children[0];
    assert.equal(a.href, '#reviews');
    assert.equal(a.attrs['aria-label'], P.aria);
    assert.deepEqual(a.children.map((c) => c.textContent), ['★★★★★', '5.0', P.count]);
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
