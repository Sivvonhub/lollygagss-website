// Nail art pages (v2.81), rebuilt in the manicure pages' layout: one H1, four
// Book buttons on the services pages' own Fresha links, prices and times equal
// to services.html, the distance cards equal to the home service page's, eight
// FAQ items equal to the FAQPage JSON-LD, three studio pictures, the page's own
// WhatsApp lines, the "we" voice, and no price question answered with only our
// prices ("How much does nail art cost?" is gone).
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
    lang: 'en', file: 'nail-art-kerobokan.html', path: '/nail-art-kerobokan', services: 'services.html', hs: 'home-service-bali.html',
    book: 'Book', from: 'from ', h1: 'Nail Art in Kerobokan',
    title: 'Nail Art in Kerobokan, Bali | From Rp 75.000 | Lollygagss',
    waHero: "Hi Lollygagss Studio, I'd like a price for this nail art design.",
    waHome: "Hi Lollygagss Studio, I'd like to ask about home service.",
    waBook: "Hi Lollygagss Studio, I'd like to book nail art.",
    cards: ['Cat Eye and Glitter', 'Hand-Painted Designs'],
    // [name on the page, name on the services page, name in the Service JSON-LD, "from" price]
    rows: [
      ['Effects (Cat Eye or Glitter)', 'Nail Art: Effects (Cat Eye or Glitter)', 'Nail Art: Effects (Cat Eye or Glitter)', false],
      ['Simple', 'Nail Art: Simple', 'Nail Art: Simple', true],
      ['Detailed', 'Nail Art: Detailed', 'Nail Art: Detailed', true],
      ['Advanced', 'Nail Art: Advanced', 'Nail Art: Advanced', true],
    ],
    first: 'Which nail art price fits my design?', gone: 'How much does nail art cost?',
    times: 'It adds 30 minutes for cat eye or glitter, 45 minutes for Simple, 1 hour for Detailed and 1 hour 30 minutes for Advanced, on top of your base service.',
    fact: '30 to 90 minutes',
    links: ['<a class="journal-card-link" href="/manicure-kerobokan">See the manicure page</a>', '<a class="journal-card-link" href="/biab-manicure-kerobokan">See the BIAB page</a>', '<a href="/nail-salon-kerobokan#prices">See all prices</a>'],
    alts: {
      'advanced-3d-nail-art-kerobokan': 'Advanced 3D nail art in silver chrome at Lollygagss Studio, Kerobokan Bali',
      'nail-art-cat-eye-kerobokan': 'Burgundy cat eye gel nails at Lollygagss Studio, Kerobokan Bali',
      'nail-art-polka-dot-kerobokan': 'Black polka dot nail art over a gel manicure at Lollygagss Studio, Kerobokan',
    },
    note: 'Google&#39;s most relevant reviews. Those that mention nails are shown first.',
    count: '86 Google reviews', aria: 'Rated 5.0 out of 5, 86 Google reviews. See reviews on this page',
  },
  {
    lang: 'id', file: 'id/nail-art-kerobokan.html', path: '/id/nail-art-kerobokan', services: 'id/services.html', hs: 'id/home-service-bali.html',
    book: 'Pesan', from: 'mulai ', h1: 'Nail Art di Kerobokan',
    title: 'Nail Art di Kerobokan, Bali | Mulai Rp 75.000 | Lollygagss',
    waHero: 'Halo Lollygagss Studio, saya mau tanya harga untuk desain nail art ini.',
    waHome: 'Halo Lollygagss Studio, saya mau tanya tentang layanan ke rumah.',
    waBook: 'Halo Lollygagss Studio, saya mau booking nail art.',
    cards: ['Cat Eye dan Glitter', 'Desain Lukis Tangan'],
    rows: [
      ['Effects (Cat Eye atau Glitter)', 'Seni Kuku: Effects (Cat Eye atau Glitter)', 'Nail Art: Effects (Cat Eye atau Glitter)', false],
      ['Sederhana', 'Seni Kuku: Sederhana', 'Nail Art: Sederhana', true],
      ['Detail', 'Seni Kuku: Detail', 'Nail Art: Detail', true],
      ['Lanjutan', 'Seni Kuku: Lanjutan', 'Nail Art: Lanjutan', true],
    ],
    first: 'Desain saya masuk harga nail art yang mana?', gone: 'Berapa harga nail art?',
    times: 'Tambahan 30 menit untuk cat eye atau glitter, 45 menit untuk Sederhana, 1 jam untuk Detail dan 1 jam 30 menit untuk Lanjutan, di luar layanan dasar.',
    fact: '30 sampai 90 menit',
    links: ['<a class="journal-card-link" href="/id/manicure-kerobokan">Lihat halaman manicure</a>', '<a class="journal-card-link" href="/id/biab-manicure-kerobokan">Lihat halaman BIAB</a>', '<a href="/id/salon-kuku-kerobokan#prices">Lihat semua harga</a>'],
    alts: {
      'advanced-3d-nail-art-kerobokan': 'Nail art 3D silver chrome tingkat lanjutan di Lollygagss Studio, Kerobokan Bali',
      'nail-art-cat-eye-kerobokan': 'Kuku gel cat eye burgundy di Lollygagss Studio, Kerobokan Bali',
      'nail-art-polka-dot-kerobokan': 'Nail art polka dot hitam di atas manikur gel di Lollygagss Studio, Kerobokan',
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
      assert.ok(html.includes(`<link rel="alternate" hreflang="${l}" href="https://lollygagss.id${p}/nail-art-kerobokan">`), l);
    }
    assert.match(html, /og:image" content="https:\/\/lollygagss\.id\/images\/og\/advanced-3d-nail-art-kerobokan-1200x630\.jpg"/);
    const twin = P.lang === 'en' ? '/id/nail-art-kerobokan' : '/nail-art-kerobokan';
    assert.ok(html.includes(`<a class="lang-btn" href="${twin}"`), 'language button opens the twin page');
  });

  const items = [...main.matchAll(/<span class="hs-row-name">([^<]+)<\/span><span class="hs-row-time">([^<]+)<\/span>(?:<span class="pd-row-desc">[^<]*<\/span>)?<\/p><p class="hs-row-price">(?:<span>(from |mulai ))?<span data-idr="(\d+)">Rp ([\d.]+)<\/span>(?:<\/span>)?<a class="btn-book-row" href="([^"]+)" target="_blank" rel="noopener">([^<]+)<\/a>/g)];

  test(`${P.file}: two cards and four Book buttons, each on the Fresha link ${P.services} uses`, () => {
    assert.deepEqual([...main.matchAll(/<h3 class="hs-menu-title">([^<]+)<\/h3>/g)].map((m) => m[1]), P.cards);
    assert.equal(items.length, 4);
    assert.equal((main.match(/class="btn-book-row"/g) || []).length, 4);
    items.forEach(([, name, , , , , href, label], i) => {
      assert.equal(decode(name), P.rows[i][0]);
      assert.equal(href, rows[P.rows[i][1]].href, `${P.rows[i][0]} link`);
      assert.equal(label, P.book);
    });
  });

  test(`${P.file}: prices and times equal ${P.services} and the Service JSON-LD`, () => {
    const ld = ldBlock(html, 'Service');
    assert.equal(ld.serviceType, 'Nail Art');
    const offers = ld.hasOfferCatalog.itemListElement;
    assert.deepEqual(offers.map((o) => o.itemOffered.name), P.rows.map((r) => r[2]));
    items.forEach(([, , time, from, idr, shown], i) => {
      const there = rows[P.rows[i][1]];
      assert.equal(+idr, rpToInt(shown));
      assert.equal(+idr, there.price, `${P.rows[i][0]}: price`);
      assert.equal(time, there.dur, `${P.rows[i][0]}: time`);
      assert.equal(+idr, +offers[i].price, `${P.rows[i][0]}: offer`);
      assert.equal(from ?? '', P.rows[i][3] ? P.from : '', `${P.rows[i][0]}: cat eye or glitter is fixed, the other three are "from" prices`);
    });
  });

  // v2.81 fixes the hero, which said nail art starts at 20 minutes.
  test(`${P.file}: the times in the hero and the question are the ones on ${P.services}`, () => {
    assert.deepEqual(P.rows.map((r) => rows[r[1]].dur), ['30m', '45m', '1h', '1h 30m']);
    assert.ok(main.includes(`<p class="hs-fact-k">${P.fact}</p>`));
    assert.ok(decode(main).includes(P.times));
    assert.doesNotMatch(decode(main), /\b20 ?m\b|20 min|20 menit/);
  });

  test(`${P.file}: every price in a price element has data-idr showing its own amount`, () => {
    const priced = [...main.matchAll(/data-idr="(\d+)">Rp ([\d.]+)</g)];
    // hero facts 2, caption 1, price rows 4, compare cards 2, band fees 2, band minimums 2
    assert.equal(priced.length, 13);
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

  test(`${P.file}: FAQPage JSON-LD equals the visible questions (eight, first open)`, () => {
    const ld = ldBlock(html, 'FAQPage');
    const visible = [...main.matchAll(/<details class="faq-item"( open)?>\s*<summary><h3 class="faq-q">([\s\S]*?)<\/h3><\/summary>\s*<div class="faq-a">([\s\S]*?)<\/div>\s*<\/details>/g)];
    assert.equal(visible.length, 8);
    assert.deepEqual(visible.map((m) => !!m[1]), [true, ...Array(7).fill(false)], 'only the first is open');
    const qa = visible.map((m) => [decode(m[2]), decode(m[3])]);
    assert.deepEqual(qa, ld.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]));
    assert.equal(qa[0][0], P.first);
    assert.ok(!html.includes(P.gone), 'no price question answered with only our prices');
    // Simon, 24 Dec 2026: no promise about how long nail art lasts, and no "most booked tier" (sales do not show it).
    assert.doesNotMatch(decode(html), /How long does nail art last|Berapa lama nail art bertahan|most booked|paling sering dipesan|Pinterest references land|referensi Pinterest berada/);
  });

  test(`${P.file}: links to the manicure, BIAB and nail salon pages, none to the BIAB article`, () => {
    for (const link of P.links) assert.equal(main.split(link).length - 1, 1, link);
    assert.ok(!main.includes('/journal/biab-bali'));
  });

  test(`${P.file}: three studio pictures with alt text in the page's language, every file present`, () => {
    const imgs = [...main.matchAll(/<img class="[^"]*" src="\/images\/services\/([a-z0-9-]+?)(?:-\d+w)?\.jpg"[\s\S]*?alt="([^"]*)"\s+([^>]*)>/g)];
    assert.deepEqual(Object.fromEntries(imgs.map((m) => [m[1], m[2]])), P.alts);
    assert.equal((main.match(/<img /g) || []).length, 3);
    imgs.forEach(([, , , rest], i) => {
      if (i === 0) { assert.match(rest, /fetchpriority="high"/); assert.doesNotMatch(rest, /loading=/); }
      else assert.match(rest, /loading="lazy"/);
    });
    const refs = new Set([...main.matchAll(/\/images\/services\/[a-z0-9-]+(?:-\d+w)?\.(?:jpg|webp|avif)/g)].map((m) => m[0]));
    assert.equal(refs.size, 3 * 12 + 1, 'three pictures at 4 widths in 3 formats, plus the hero plain jpg');
    for (const r of refs) assert.ok(existsSync(ROOT + r.slice(1)), `${r} is missing`);
    // The picture with the bottle stays (Simon, 24 Dec 2026), but no text names the brand.
    assert.doesNotMatch(decode(html), /gel bottle|TGB/i);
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
    assert.doesNotMatch(text, /\bLina\b|\bI'm\b|\bI own\b|\bI will\b|\bI confirm\b|\bso I can\b|Saya Lina|\bsaya akan\b|supaya saya|standar saya/, 'the page speaks as "we"');
    assert.doesNotMatch(text, /shellac|acrylic|akrilik|polygel|lash lift|master technician|15 km|Style Lashes/i);
    if (P.lang === 'id') assert.doesNotMatch(text, /technician|villa\b|\bkamu\b/i, 'teknisi, vila and Anda');
    assert.ok(!html.includes('—'), 'no em dash');
  });

  test(`${P.file}: rating line is empty in the HTML, no typed rating, count or review`, () => {
    assert.ok(main.includes('<div class="mn-rating" id="mnRating"></div>'));
    assert.doesNotMatch(main, /\b5[.,]0\b|\d+ (?:Google reviews|reviews|ulasan)|★/);
    assert.ok(!main.includes('absolutely beautiful and neatly done'), 'the typed review is replaced by the live feed');
    assert.ok(main.includes(`<p class="hs-under" id="hsReviewsNote" hidden>${P.note}</p>`), 'the note under the reviews');
  });

  test(`${P.file}: reviews that mention nails come first, others fill the gap`, async () => {
    assert.deepEqual((await runReviews(html, feedOf(LASH, NAIL1, NAIL2))).names, ['Nail one', 'Nail two']);
    assert.deepEqual((await runReviews(html, feedOf(LASH, OTHER, NAIL2))).names, ['Nail two', 'Lash']);
    assert.deepEqual((await runReviews(html, feedOf(LASH, OTHER))).names, ['Lash', 'Other']);
  });

  test(`${P.file}: rating line reads the live feed`, async () => {
    const { mnRating, hsRating, hsReviews, hsReviewsNote } = await runReviews(html, feedOf(NAIL1, NAIL2));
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
