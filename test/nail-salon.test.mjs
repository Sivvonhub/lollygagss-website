// Nail salon pages (v2.76), rebuilt in the manicure pages' layout. It is the
// overview page: twenty price rows on the services pages' own Fresha links,
// prices and times equal to services.html and the Service JSON-LD, the distance
// cards equal to the home service page's, eleven FAQ items equal to the FAQPage
// JSON-LD, seven pictures with alt text in the page's language, the page's own
// three WhatsApp lines unchanged, and a review script that puts reviews about
// nails first.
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
    lang: 'en', file: 'nail-salon-kerobokan.html', path: '/nail-salon-kerobokan', services: 'services.html', hs: 'home-service-bali.html', manicure: 'manicure-kerobokan.html',
    book: 'Book', from: 'from ', h1: 'Nail Salon in Kerobokan',
    title: 'Nail Salon Kerobokan | BIAB, Gel &amp; Nail Art | Lollygagss',
    description: 'Boutique nail studio in Kerobokan Kelod, 10 to 15 minutes from Seminyak. BIAB Rp 325.000, gel manicure Rp 195.000, nail art from Rp 75.000. Open 7 days.',
    waHero: "Hi Lollygagss Studio, I'd like to ask about a nail appointment.",
    waHome: "Hi Lollygagss Studio, I'd like to ask about home service.",
    waBook: "Hi Lollygagss Studio, I'd like to book a nail appointment.",
    cards: ['Manicures', 'Pedicures', 'Extensions and Removal', 'Nail Art', 'Lash Extensions'],
    // name on this page -> name on the services page, "from" price
    rows: [['Gel Manicure', 'Gel Manicure'], ['BIAB Manicure', 'BIAB Manicure (Builder Overlay)'], ['Express Manicure', 'Express Manicure'],
      ['Express Pedicure', 'Express Pedicure'], ['Express Gel Pedicure', 'Express Gel Pedicure'], ['Classic Pedicure', 'Classic Pedicure'], ['Gel Pedicure', 'Gel Pedicure'],
      ['Gel Tip Extensions', 'Gel Tip Extensions'], ['Hard Gel Extensions', 'Hard Gel Extensions'], ['Gel Removal', 'Gel Removal'], ['Hard Gel & Extension Removal', 'Hard Gel & Extension Removal'],
      ['Effects (Cat Eye or Glitter)', 'Effects (Cat Eye or Glitter)'], ['Simple', 'Simple', true], ['Detailed', 'Detailed', true], ['Advanced', 'Advanced', true],
      ['Classic Lashes', 'Classic Lashes'], ['Volume Lashes', 'Volume Lashes'], ['Classic Lash Infill', 'Classic Lash Infill'], ['Volume Lash Infill', 'Volume Lash Infill'], ['Lash Removal', 'Lash Removal']],
    links: ['/manicure-kerobokan', '/biab-manicure-kerobokan', '/pedicure-kerobokan', '/nail-art-kerobokan', '/lash-extensions-kerobokan', '/home-service-bali'],
    friend: {
      head: 'Coming With a Friend?', villa: '/home-service-bali',
      body: 'Come at the same time and we will do your nails side by side, one technician each. You each pay the normal price for your own service, with no extra fee. Two technicians work Tuesday to Saturday. Message us on WhatsApp first so both are free. Three or four of you? We look after two at a time, or we can come to your villa.',
      q: 'Can two of us have our nails done at the same time?',
      a: 'Yes, Tuesday to Saturday, one technician each, at no extra fee. Message us on WhatsApp first so both are free. On Sunday and Monday one technician works, so you would go one after the other.',
    },
    alts: {
      'lollygagss-studio-kerobokan-shopfront': 'Lollygagss Studio shopfront on Jl. Persada II, Kerobokan Kelod, Bali',
      'manicure-gel-nude-kerobokan': 'Gel manicure in one glossy nude pink at Lollygagss Studio, Kerobokan Bali',
      'pedicure-white-gel-kerobokan': 'Toenails in white gel colour after a pedicure at Lollygagss Studio, Kerobokan Bali',
      'nail-extensions-nude-kerobokan': 'Nude nail extensions at Lollygagss Studio, Kerobokan Bali',
      'nail-art-abstract-kerobokan': 'Hand-painted abstract nail art at Lollygagss Studio, Kerobokan Bali',
      'lash-extensions-volume-kerobokan': 'Volume lash extensions close up at Lollygagss Studio, Kerobokan Bali',
      'studio-technician-at-work-kerobokan': "A technician doing a client's nails at the table in Lollygagss Studio, Kerobokan Bali",
    },
    note: 'Google&#39;s most relevant reviews. Those that mention nails are shown first.',
    count: '86 Google reviews', aria: 'Rated 5.0 out of 5, 86 Google reviews. See reviews on this page',
  },
  {
    lang: 'id', file: 'id/salon-kuku-kerobokan.html', path: '/id/salon-kuku-kerobokan', services: 'id/services.html', hs: 'id/home-service-bali.html', manicure: 'id/manicure-kerobokan.html',
    book: 'Pesan', from: 'mulai ', h1: 'Salon Kuku di Kerobokan',
    title: 'Salon Kuku di Kerobokan, Bali | Lollygagss Studio',
    waHero: 'Halo Lollygagss Studio, saya mau tanya jadwal untuk perawatan kuku.',
    waHome: 'Halo Lollygagss Studio, saya mau tanya tentang layanan ke rumah.',
    waBook: 'Halo Lollygagss Studio, saya mau booking perawatan kuku.',
    cards: ['Manicure', 'Pedicure', 'Ekstensi dan Pelepasan', 'Nail Art', 'Eyelash Extension'],
    rows: [['Manikur Gel', 'Manikur Gel'], ['Manikur BIAB', 'Manikur BIAB (Builder Overlay)'], ['Express Manicure', 'Express Manicure'],
      ['Express Pedicure', 'Express Pedicure'], ['Express Gel Pedicure', 'Express Gel Pedicure'], ['Classic Pedicure', 'Classic Pedicure'], ['Gel Pedicure', 'Gel Pedicure'],
      ['Ekstensi Tip Gel', 'Ekstensi Tip Gel'], ['Ekstensi Hard Gel', 'Ekstensi Hard Gel'], ['Pelepasan Gel', 'Pelepasan Gel'], ['Pelepasan Hard Gel & Ekstensi', 'Pelepasan Hard Gel & Ekstensi'],
      ['Effects (Cat Eye atau Glitter)', 'Effects (Cat Eye atau Glitter)'], ['Sederhana', 'Sederhana', true], ['Detail', 'Detail', true], ['Lanjutan', 'Lanjutan', true],
      ['Bulu Mata Classic', 'Bulu Mata Classic'], ['Bulu Mata Volume', 'Bulu Mata Volume'], ['Isi Ulang Bulu Mata Classic', 'Isi Ulang Bulu Mata Classic'], ['Isi Ulang Bulu Mata Volume', 'Isi Ulang Bulu Mata Volume'], ['Pelepasan Bulu Mata', 'Pelepasan Bulu Mata']],
    links: ['/id/manicure-kerobokan', '/id/biab-manicure-kerobokan', '/id/pedicure-kerobokan', '/id/nail-art-kerobokan', '/id/lash-extensions-kerobokan', '/id/home-service-bali'],
    friend: {
      head: 'Datang Bersama Teman?', villa: '/id/home-service-bali',
      body: 'Datang pada jam yang sama dan kuku Anda berdua kami kerjakan berdampingan, masing-masing dengan satu teknisi. Masing-masing membayar harga normal untuk layanannya sendiri, tanpa biaya tambahan. Dua teknisi bekerja Selasa sampai Sabtu. Chat kami dulu lewat WhatsApp supaya keduanya tersedia. Datang bertiga atau berempat? Kami melayani dua orang sekaligus, atau kami bisa datang ke vila Anda.',
      q: 'Bisa kuku kami berdua dikerjakan pada waktu yang sama?',
      a: 'Bisa, Selasa sampai Sabtu, masing-masing dengan satu teknisi, tanpa biaya tambahan. Chat kami dulu lewat WhatsApp supaya keduanya tersedia. Hari Minggu dan Senin hanya satu teknisi yang bekerja, jadi Anda dikerjakan bergantian.',
    },
    alts: {
      'lollygagss-studio-kerobokan-shopfront': 'Tampak depan Lollygagss Studio di Jl. Persada II, Kerobokan Kelod, Bali',
      'manicure-gel-nude-kerobokan': 'Nail gel satu warna nude pink mengilap di Lollygagss Studio, Kerobokan Bali',
      'pedicure-white-gel-kerobokan': 'Kuku kaki dengan warna gel putih setelah pedicure di Lollygagss Studio, Kerobokan Bali',
      'nail-extensions-nude-kerobokan': 'Ekstensi kuku warna nude di Lollygagss Studio, Kerobokan Bali',
      'nail-art-abstract-kerobokan': 'Nail art abstrak lukis tangan di Lollygagss Studio, Kerobokan Bali',
      'lash-extensions-volume-kerobokan': 'Detail volume eyelash extension di Lollygagss Studio, Kerobokan Bali',
      'studio-technician-at-work-kerobokan': 'Teknisi mengerjakan kuku klien di meja Lollygagss Studio, Kerobokan Bali',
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

  test(`${P.file}: one H1, the page's own title, canonical and hreflang set`, () => {
    const h1s = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)];
    assert.deepEqual(h1s.map((m) => decode(m[1])), [P.h1]);
    assert.ok(html.includes(`<title>${P.title}</title>`));
    if (P.description) assert.ok(html.includes(`<meta name="description" content="${P.description}">`));
    assert.ok(html.includes(`<link rel="canonical" href="https://lollygagss.id${P.path}">`));
    for (const [l, p] of [['en', '/nail-salon-kerobokan'], ['id', '/id/salon-kuku-kerobokan'], ['x-default', '/nail-salon-kerobokan']]) {
      assert.ok(html.includes(`<link rel="alternate" hreflang="${l}" href="https://lollygagss.id${p}">`), l);
    }
    assert.match(html, /og:image" content="https:\/\/lollygagss\.id\/images\/og\/lollygagss-studio-kerobokan-shopfront-1200x630\.jpg"/);
    const twin = P.lang === 'en' ? '/id/salon-kuku-kerobokan' : '/nail-salon-kerobokan';
    assert.ok(html.includes(`<a class="lang-btn" href="${twin}"`), 'language button opens the twin page');
  });

  const items = [...main.matchAll(/<span class="hs-row-name">([^<]+)<\/span><span class="hs-row-time">([^<]+)<\/span><\/p><p class="hs-row-price"><span>(from |mulai )?<span data-idr="(\d+)">Rp ([\d.]+)<\/span><\/span><a class="btn-book-row" href="([^"]+)" target="_blank" rel="noopener">([^<]+)<\/a>/g)];

  test(`${P.file}: five cards and twenty Book buttons, each on the Fresha link ${P.services} uses`, () => {
    assert.deepEqual([...main.matchAll(/<h3 class="hs-menu-title">([^<]+)<\/h3>/g)].map((m) => m[1]), P.cards);
    assert.equal(items.length, 20);
    assert.equal((main.match(/class="btn-book-row"/g) || []).length, 20);
    items.forEach(([, name, , , , , href, label], i) => {
      const [here, there] = P.rows[i];
      assert.equal(decode(name), here);
      assert.ok(rows[there], `${there} is on ${P.services}`);
      assert.equal(href, rows[there].href, `${here} link`);
      assert.equal(label, P.book);
    });
  });

  test(`${P.file}: prices and times equal ${P.services} and the Service JSON-LD`, () => {
    const ld = ldBlock(html, 'Service');
    assert.equal(ld.serviceType, 'Nail Salon');
    const offers = ld.hasOfferCatalog.itemListElement;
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
  });

  test(`${P.file}: every price in a price element has data-idr showing its own amount`, () => {
    const priced = [...main.matchAll(/data-idr="(\d+)">Rp ([\d.]+)</g)];
    // hero fact 1, price rows 20, "which one" cards 3, band fees 2, band minimums 2
    assert.equal(priced.length, 28);
    for (const [, idr, shown] of priced) assert.equal(+idr, rpToInt(shown));
    // FAQ answers keep their prices in the sentence, as on the manicure page.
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
    assert.deepEqual(ids, ['prices', 'which-service', 'good-to-know', 'home-service', 'reviews', 'questions']);
    for (const id of ids) assert.equal(html.split(` id="${id}"`).length - 1, 1, `one #${id}`);
  });

  test(`${P.file}: FAQPage JSON-LD equals the visible questions (eleven, first open)`, () => {
    const ld = ldBlock(html, 'FAQPage');
    const visible = [...main.matchAll(/<details class="faq-item"( open)?>\s*<summary><h3 class="faq-q">([\s\S]*?)<\/h3><\/summary>\s*<div class="faq-a">([\s\S]*?)<\/div>\s*<\/details>/g)];
    assert.equal(visible.length, 11);
    assert.deepEqual(visible.map((m) => !!m[1]), [true, ...Array(10).fill(false)], 'only the first is open');
    assert.deepEqual(visible.map((m) => [decode(m[2]), decode(m[3])]), ld.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]));
  });

  // v2.79: two friends at the same time, one technician each (Simon, 24 Dec 2026).
  test(`${P.file}: the "coming with a friend" block and question, within what the studio can do`, () => {
    const blocks = [...main.matchAll(/<div class="hs-who-b"><h3 class="hs-who-k">([^<]+)<\/h3><p class="hs-who-t">([\s\S]*?)<\/p><\/div>/g)];
    assert.equal(blocks.length, 4);
    assert.equal(blocks[1][1], P.friend.head);
    assert.equal(decode(blocks[1][2]), P.friend.body);
    assert.equal(blocks[1][2].split(`<a href="${P.friend.villa}">`).length - 1, 1, 'the villa words open the home service page');
    assert.doesNotMatch(blocks[1][2], /wa\.me/, 'no new WhatsApp link: those are part of the tracking');
    // v2.80: come at the same time and message first; no promise to book first or to hold both technicians.
    assert.doesNotMatch(decode(blocks[1][2]), /Book the same start time|hold both|Pesan jam mulai|mengosongkan jadwal/);
    const qa = [...main.matchAll(/<h3 class="faq-q">([\s\S]*?)<\/h3><\/summary>\s*<div class="faq-a">([\s\S]*?)<\/div>/g)].map((m) => [decode(m[1]), decode(m[2])]);
    assert.deepEqual(qa[7], [P.friend.q, P.friend.a], 'straight after the manicure and pedicure question');
    const text = decode(blocks[1][2]) + ' ' + P.friend.a;
    assert.doesNotMatch(text, /\bgroup|bridal|wedding|rombongan|pengantin|pernikahan|discount|diskon|walk-in|lash|bulu mata/i);
    assert.match(text, P.lang === 'en' ? /Tuesday to Saturday[\s\S]*Sunday and Monday one technician/ : /Selasa sampai Sabtu[\s\S]*Minggu dan Senin hanya satu teknisi/);
  });

  test(`${P.file}: seven pictures with alt text in the page's language, every file present`, () => {
    const imgs = [...main.matchAll(/<img class="[^"]*" src="\/images\/services\/([a-z-]+?)(?:-\d+w)?\.jpg"[\s\S]*?alt="([^"]*)"\s+([^>]*)>/g)];
    assert.deepEqual(Object.fromEntries(imgs.map((m) => [m[1], m[2]])), P.alts);
    assert.equal((main.match(/<img /g) || []).length, 7);
    imgs.forEach(([, , , rest], i) => {
      if (i === 0) { assert.match(rest, /fetchpriority="high"/); assert.doesNotMatch(rest, /loading=/); }
      else assert.match(rest, /loading="lazy"/);
    });
    const refs = new Set([...main.matchAll(/\/images\/services\/[a-z-]+(?:-\d+w)?\.(?:jpg|webp|avif)/g)].map((m) => m[0]));
    // six pictures at 4 widths and the studio picture at 2, in 3 formats, plus the shopfront's plain jpg
    assert.equal(refs.size, 6 * 12 + 6 + 1);
    for (const r of refs) assert.ok(existsSync(ROOT + r.slice(1)), `${r} is missing`);
    assert.doesNotMatch(main, /images\/(?:gbp|gallery)\//, 'pictures come from images/services');
  });

  test(`${P.file}: the hero picture is preloaded once, as AVIF, at the sizes the picture itself uses`, () => {
    const pre = [...html.matchAll(/<link rel="preload" as="image"[^>]*?imagesizes="([^"]+)"/g)].map((m) => m[1]);
    const hero = /<img class="lp-hero-img hs-portrait"[\s\S]*?sizes="([^"]+)"/.exec(main)[1];
    // One format only: a second (WebP) preload made browsers download the hero twice.
    assert.doesNotMatch(html, /<link rel="preload" as="image" type="image\/webp"/);
    assert.match(html, /<link rel="preload" as="image" type="image\/avif"/);
    assert.deepEqual(pre, [hero]);
  });

  test(`${P.file}: the page's three WhatsApp lines are the ones it had before`, () => {
    const texts = [...html.matchAll(/href="(https:\/\/wa\.me\/6285121950351\?text=[^"]+)"/g)].map((m) => new URL(m[1]).searchParams.get('text'));
    // hero, home service band, closing panel, phone bar, floating button
    assert.deepEqual(texts, [P.waHero, P.waHome, P.waBook, P.waBook, P.waBook]);
  });

  test(`${P.file}: links to each service page in its own language`, () => {
    for (const href of P.links) assert.ok(main.includes(`href="${href}"`), href);
  });

  test(`${P.file}: wording rules`, () => {
    const text = decode(main);
    assert.doesNotMatch(text, /\bLina\b/, 'the page speaks as "we"');
    assert.doesNotMatch(text, /shellac|acrylic|akrilik|polygel|lash lift|master technician|15 km|Style Lashes/i);
    if (P.lang === 'id') assert.doesNotMatch(text, /technician|villa\b|\bkamu\b/i, 'teknisi, vila and Anda');
    assert.ok(!html.includes('—'), 'no em dash');
  });

  test(`${P.file}: rating line is empty in the HTML, no typed rating or count`, () => {
    assert.ok(main.includes('<div class="mn-rating" id="mnRating"></div>'));
    assert.doesNotMatch(main, /\b5[.,]0\b|\d+ (?:Google reviews|reviews|ulasan)|★/);
    assert.ok(main.includes(`<p class="hs-under" id="hsReviewsNote" hidden>${P.note}</p>`), 'the note under the reviews');
  });

  test(`${P.file}: the review script is the manicure page's`, () => {
    const script = (s) => [...s.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((x) => x.includes("fetch('/api/reviews')"));
    assert.deepEqual(script(html), script(read(P.manicure)));
  });

  test(`${P.file}: reviews that mention nails come first, others fill the gap`, async () => {
    assert.deepEqual((await runReviews(html, feedOf(LASH, NAIL1, NAIL2))).names, ['Nail one', 'Nail two']);
    assert.deepEqual((await runReviews(html, feedOf(LASH, LASH2, NAIL1))).names, ['Nail one', 'Lash']);
    assert.deepEqual((await runReviews(html, feedOf(LASH, LASH2))).names, ['Lash', 'Lash two'], '"gentle" is not "gel"');
    const low = review('Low', NAIL1.text, 3);
    const short = review('Short', 'Great nails');
    assert.deepEqual((await runReviews(html, feedOf(low, short, LASH, NAIL2))).names, ['Nail two', 'Lash'], 'rating 4 or more, over 40 characters');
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
