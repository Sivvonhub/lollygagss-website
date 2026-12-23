// Lash extension pages (v2.77), rebuilt in the manicure pages' layout: one H1,
// five Book buttons on the services pages' own Fresha links, prices and times
// equal to services.html and the Service JSON-LD, the distance cards equal to
// the home service page's, ten FAQ items equal to the FAQPage JSON-LD with the
// approved "What is included" question first, three pictures, the page's own
// WhatsApp lines, and a review script that puts reviews about lashes first.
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
    lang: 'en', file: 'lash-extensions-kerobokan.html', path: '/lash-extensions-kerobokan', services: 'services.html', hs: 'home-service-bali.html',
    book: 'Book', h1: 'Lash Extensions in Kerobokan',
    title: 'Lash Extensions in Kerobokan, Bali | Lollygagss Studio',
    waHero: 'Hi Lollygagss Studio, I have a question about lash extensions.',
    waHome: "Hi Lollygagss Studio, I'd like to ask about home service.",
    waBook: "Hi Lollygagss Studio, I'd like to book lash extensions.",
    cards: ['Classic and Volume Sets', 'Lash Infills and Removal'],
    rows: ['Classic Lashes', 'Volume Lashes', 'Classic Lash Infill', 'Volume Lash Infill', 'Lash Removal'],
    first: ['What is included in a set of lash extensions?', 'We start with a short consultation and map the set to your eye shape and natural lashes. Classic is one extension on each natural lash, for a light, natural look. Volume uses fine fans for a fuller one. Classic takes 2 hours and is Rp 250.000. Volume takes 2 hours 30 minutes and is Rp 350.000.'],
    rule: 'An infill needs at least 50% of your lashes remaining and must be within three weeks.',
    alts: {
      'lash-extensions-volume-kerobokan': 'Volume lash extensions close up at Lollygagss Studio, Kerobokan Bali',
      'lash-extensions-classic-kerobokan': 'Classic lash extensions on a client at Lollygagss Studio, Kerobokan',
      'lash-extensions-closed-eyes-kerobokan': 'Lash extensions seen with the eyes closed at Lollygagss Studio, Kerobokan Bali',
    },
    note: 'Google&#39;s most relevant reviews. Those that mention lashes are shown first.',
    count: '86 Google reviews', aria: 'Rated 5.0 out of 5, 86 Google reviews. See reviews on this page',
  },
  {
    lang: 'id', file: 'id/lash-extensions-kerobokan.html', path: '/id/lash-extensions-kerobokan', services: 'id/services.html', hs: 'id/home-service-bali.html',
    book: 'Pesan', h1: 'Eyelash Extension di Kerobokan',
    title: 'Eyelash Extension di Kerobokan, Bali | Lollygagss Studio',
    waHero: 'Halo Lollygagss Studio, saya mau tanya tentang lash extension.',
    waHome: 'Halo Lollygagss Studio, saya mau tanya tentang layanan ke rumah.',
    waBook: 'Halo Lollygagss Studio, saya mau booking lash extension.',
    cards: ['Set Classic dan Volume', 'Isi Ulang dan Pelepasan'],
    rows: ['Bulu Mata Classic', 'Bulu Mata Volume', 'Isi Ulang Bulu Mata Classic', 'Isi Ulang Bulu Mata Volume', 'Pelepasan Bulu Mata'],
    first: ['Apa yang termasuk dalam satu set eyelash extension?', 'Kami mulai dengan konsultasi singkat dan memetakan set sesuai bentuk mata dan bulu mata asli Anda. Classic memakai satu extension pada satu bulu mata asli, natural dan ringan. Volume memakai beberapa helai halus yang dibentuk kipas pada setiap bulu mata asli, jadi lebih tebal. Set Classic memakan waktu 2 jam, harganya Rp 250.000. Set Volume memakan waktu 2 jam 30 menit, harganya Rp 350.000.'],
    rule: 'Isi ulang membutuhkan minimal 50% bulu mata masih ada dan dilakukan dalam 3 minggu.',
    alts: {
      'lash-extensions-volume-kerobokan': 'Detail volume eyelash extension di Lollygagss Studio, Kerobokan Bali',
      'lash-extensions-classic-kerobokan': 'Extension bulu mata Classic pada klien di Lollygagss Studio, Kerobokan',
      'lash-extensions-closed-eyes-kerobokan': 'Eyelash extension dilihat dengan mata tertutup di Lollygagss Studio, Kerobokan Bali',
    },
    note: 'Ulasan paling relevan dari Google. Yang menyebut bulu mata ditampilkan lebih dulu.',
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

  test(`${P.file}: one H1, the page's own title, canonical and hreflang set`, () => {
    const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)];
    assert.deepEqual(h1s.map((m) => decode(m[1])), [P.h1]);
    assert.ok(html.includes(`<title>${P.title}</title>`));
    assert.ok(html.includes(`<link rel="canonical" href="https://lollygagss.id${P.path}">`));
    for (const [l, p] of [['en', ''], ['id', '/id'], ['x-default', '']]) {
      assert.ok(html.includes(`<link rel="alternate" hreflang="${l}" href="https://lollygagss.id${p}/lash-extensions-kerobokan">`), l);
    }
    assert.match(html, /og:image" content="https:\/\/lollygagss\.id\/images\/og\/lash-extensions-volume-kerobokan-1200x630\.jpg"/);
    const twin = P.lang === 'en' ? '/id/lash-extensions-kerobokan' : '/lash-extensions-kerobokan';
    assert.ok(html.includes(`<a class="lang-btn" href="${twin}"`), 'language button opens the twin page');
  });

  const items = [...main.matchAll(/<span class="hs-row-name">([^<]+)<\/span><span class="hs-row-time">([^<]+)<\/span>(?:<span class="pd-row-desc">[^<]*<\/span>)?<\/p><p class="hs-row-price"><span data-idr="(\d+)">Rp ([\d.]+)<\/span><a class="btn-book-row" href="([^"]+)" target="_blank" rel="noopener">([^<]+)<\/a>/g)];

  test(`${P.file}: two cards and five Book buttons, each on the Fresha link ${P.services} uses`, () => {
    assert.deepEqual([...main.matchAll(/<h3 class="hs-menu-title">([^<]+)<\/h3>/g)].map((m) => m[1]), P.cards);
    assert.equal(items.length, 5);
    assert.equal((main.match(/class="btn-book-row"/g) || []).length, 5);
    items.forEach(([, name, , , , href, label], i) => {
      assert.equal(decode(name), P.rows[i]);
      assert.equal(href, rows[P.rows[i]].href, `${P.rows[i]} link`);
      assert.equal(label, P.book);
    });
  });

  test(`${P.file}: prices and times equal ${P.services} and the Service JSON-LD`, () => {
    const ld = ldBlock(html, 'Service');
    assert.equal(ld.serviceType, 'Eyelash Extensions');
    const offers = ld.hasOfferCatalog.itemListElement;
    assert.deepEqual(offers.map((o) => o.itemOffered.name), P.rows);
    items.forEach(([, , time, idr, shown], i) => {
      const there = rows[P.rows[i]];
      assert.equal(+idr, rpToInt(shown));
      assert.equal(+idr, there.price, `${P.rows[i]}: price`);
      assert.equal(time, there.dur, `${P.rows[i]}: time`);
      assert.equal(+idr, +offers[i].price, `${P.rows[i]}: offer`);
    });
  });

  test(`${P.file}: every price in a price element has data-idr showing its own amount`, () => {
    const priced = [...main.matchAll(/data-idr="(\d+)">Rp ([\d.]+)</g)];
    // hero facts 3, caption 1, price rows 5, compare cards 2, band fees 2, band minimums 2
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

  test(`${P.file}: FAQPage JSON-LD equals the visible questions (ten, the approved one first and open)`, () => {
    const ld = ldBlock(html, 'FAQPage');
    const visible = [...main.matchAll(/<details class="faq-item"( open)?>\s*<summary><h3 class="faq-q">([\s\S]*?)<\/h3><\/summary>\s*<div class="faq-a">([\s\S]*?)<\/div>\s*<\/details>/g)];
    assert.equal(visible.length, 10);
    assert.deepEqual(visible.map((m) => !!m[1]), [true, ...Array(9).fill(false)], 'only the first is open');
    assert.deepEqual(visible.map((m) => [decode(m[2]), decode(m[3])]), ld.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]));
    assert.deepEqual([decode(visible[0][2]), decode(visible[0][3])], P.first, 'the question approved on 23 Dec, word for word');
  });

  test(`${P.file}: the infill rule and the humidity guide link are kept`, () => {
    assert.ok(decode(main).includes(P.rule));
    assert.ok(main.includes('href="/journal/lash-extensions-bali-humidity"'));
  });

  test(`${P.file}: three pictures with alt text in the page's language, every file present`, () => {
    const imgs = [...main.matchAll(/<img class="[^"]*" src="\/images\/services\/([a-z-]+?)(?:-\d+w)?\.jpg"[\s\S]*?alt="([^"]*)"\s+([^>]*)>/g)];
    assert.deepEqual(Object.fromEntries(imgs.map((m) => [m[1], m[2]])), P.alts);
    assert.equal((main.match(/<img /g) || []).length, 3);
    imgs.forEach(([, , , rest], i) => {
      if (i === 0) { assert.match(rest, /fetchpriority="high"/); assert.doesNotMatch(rest, /loading=/); }
      else assert.match(rest, /loading="lazy"/);
    });
    const refs = new Set([...main.matchAll(/\/images\/services\/[a-z-]+(?:-\d+w)?\.(?:jpg|webp|avif)/g)].map((m) => m[0]));
    assert.equal(refs.size, 3 * 12 + 1, 'three pictures at 4 widths in 3 formats, plus the hero plain jpg');
    for (const r of refs) assert.ok(existsSync(ROOT + r.slice(1)), `${r} is missing`);
  });

  test(`${P.file}: the hero picture is preloaded once, as AVIF, at the sizes the picture itself uses`, () => {
    const pre = [...html.matchAll(/<link rel="preload" as="image"[^>]*?imagesizes="([^"]+)"/g)].map((m) => m[1]);
    const hero = /<img class="lp-hero-img hs-portrait"[\s\S]*?sizes="([^"]+)"/.exec(main)[1];
    // One format only: a second (WebP) preload made browsers download the hero twice.
    assert.doesNotMatch(html, /<link rel="preload" as="image" type="image\/webp"/);
    assert.match(html, /<link rel="preload" as="image" type="image\/avif"/);
    assert.deepEqual(pre, [hero]);
  });

  test(`${P.file}: the page's own WhatsApp lines, plus the home service line`, () => {
    const texts = [...html.matchAll(/href="(https:\/\/wa\.me\/6285121950351\?text=[^"]+)"/g)].map((m) => new URL(m[1]).searchParams.get('text'));
    // hero, home service band, closing panel, phone bar, floating button
    assert.deepEqual(texts, [P.waHero, P.waHome, P.waBook, P.waBook, P.waBook]);
  });

  test(`${P.file}: wording rules`, () => {
    const text = decode(main);
    assert.doesNotMatch(text, /\bLina\b|\bI'm\b|\bI own\b|my lash clients|Saya Lina|klien lash saya/, 'the page speaks as "we"');
    assert.doesNotMatch(text, /shellac|acrylic|akrilik|polygel|lash lift|master technician|15 km|Style Lashes/i);
    if (P.lang === 'id') assert.doesNotMatch(text, /technician|villa\b|\bkamu\b/i, 'teknisi, vila and Anda');
    assert.ok(!html.includes('—'), 'no em dash');
  });

  test(`${P.file}: rating line is empty in the HTML, no typed rating or count`, () => {
    assert.ok(main.includes('<div class="mn-rating" id="mnRating"></div>'));
    assert.doesNotMatch(main, /\b5[.,]0\b|\d+ (?:Google reviews|reviews|ulasan)|★/);
    assert.ok(main.includes(`<p class="hs-under" id="hsReviewsNote" hidden>${P.note}</p>`), 'the note under the reviews');
  });

  test(`${P.file}: reviews that mention lashes come first, others fill the gap`, async () => {
    assert.deepEqual((await runReviews(html, feedOf(NAIL1, LASH, LASH2))).names, ['Lash', 'Lash two']);
    assert.deepEqual((await runReviews(html, feedOf(NAIL1, NAIL2, LASH))).names, ['Lash', 'Nail one']);
    assert.deepEqual((await runReviews(html, feedOf(NAIL1, NAIL2))).names, ['Nail one', 'Nail two']);
    const splash = review('Splash', 'We made a splash at the party and the flash photos looked great all night.');
    assert.deepEqual((await runReviews(html, feedOf(splash, LASH))).names, ['Lash', 'Splash'], '"splash" and "flash" are not "lash"');
    const low = review('Low', LASH.text, 3);
    assert.deepEqual((await runReviews(html, feedOf(low, NAIL1, LASH2))).names, ['Lash two', 'Nail one'], 'rating 4 or more');
    for (const word of ['lash', 'Lashes', 'EYELASH', 'eyelashes', 'bulu mata']) {
      const r = review('Word', `Everything about this ${word} visit was lovely and I will be back soon.`);
      assert.equal((await runReviews(html, feedOf(NAIL1, r))).names[0], 'Word', word);
    }
  });

  test(`${P.file}: rating line reads the live feed`, async () => {
    const { mnRating, hsRating, hsReviews, hsReviewsNote } = await runReviews(html, feedOf(LASH, NAIL1));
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
