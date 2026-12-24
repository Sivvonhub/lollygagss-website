// v2.85: the home page first screen. Words on the left and three photos on the
// right on laptops; on phones the studio name, the H1 line, the three photos in
// one row, the rating and hours line and View Services. The photos are whole
// (3:4 frames), each photo and its label is one link, and the rating number
// comes from the live feed only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const read = (f) => readFileSync(f, 'utf8');
const count = (s, sub) => s.split(sub).length - 1;

const PAGES = [
  {
    file: 'index.html', p: '', fresha: 'https://www.fresha.com/en-GB/a/',
    h1: '<h1 class="hero-sub">Nail and Lash Studio in Kerobokan, Bali. <a class="sv-hero-hs" href="/home-service-bali">Home service available.</a></h1>',
    label: 'on Google', hours: 'Open every day, 09:00 to 19:00',
    buttons: ['Book Now', 'View Services'],
    photos: [
      ['biab', '/biab-manicure-kerobokan', 'biab-manicure-kerobokan', 'BIAB builder gel manicure at Lollygagss Studio, Kerobokan Bali', 'BIAB Manicure', 'Strengthening builder gel over natural nails'],
      ['lash', '/lash-extensions-kerobokan', 'lash-extensions-volume-kerobokan', 'Volume lash extensions close up at Lollygagss Studio, Kerobokan Bali', 'Lashes', 'Classic and Volume sets, and infills'],
      ['art', '/nail-art-kerobokan', 'advanced-3d-nail-art-kerobokan', 'Advanced 3D nail art in silver chrome at Lollygagss Studio, Kerobokan Bali', 'Nail Art', 'Four tiers, from cat eye to 3D'],
    ],
    gel: ['Gel manicure', 'Gel colour or a quick Express Manicure'], biab: 'BIAB manicure',
    cards: ['Nails', 'Pedicures', 'Lashes', 'Home Service'], pediAll: 'All pedicures and prices',
    pedi: [['/pedicure-kerobokan', 'Pedicure prices', 'Dry or wet, with or without gel colour'],
      ['/pedicure-kerobokan#dry-or-wet', 'Dry or wet?', 'No soak, or a soak with callus and heel care and a massage'],
      ['/pedicure-kerobokan#good-to-know', 'Hands and feet together', 'Message us on WhatsApp first so both are free']],
  },
  {
    file: 'id/index.html', p: '/id', fresha: 'https://www.fresha.com/id/a/',
    h1: '<h1 class="hero-sub">Studio Kuku dan Bulu Mata di Kerobokan, Bali. <a class="sv-hero-hs" href="/id/home-service-bali">Layanan ke rumah tersedia.</a></h1>',
    label: 'di Google', hours: 'Buka setiap hari, 09.00–19.00',
    buttons: ['Pesan Sekarang', 'Lihat Layanan'],
    photos: [
      ['biab', '/id/biab-manicure-kerobokan', 'biab-manicure-kerobokan', 'Manikur BIAB builder gel di Lollygagss Studio, Kerobokan Bali', 'Manikur BIAB', 'Builder gel penguat di atas kuku asli'],
      ['lash', '/id/lash-extensions-kerobokan', 'lash-extensions-volume-kerobokan', 'Detail volume eyelash extension di Lollygagss Studio, Kerobokan Bali', 'Bulu Mata', 'Set Classic dan Volume, serta isi ulang'],
      ['art', '/id/nail-art-kerobokan', 'advanced-3d-nail-art-kerobokan', 'Nail art 3D silver chrome tingkat lanjutan di Lollygagss Studio, Kerobokan Bali', 'Nail Art', 'Empat tingkat, dari cat eye sampai 3D'],
    ],
    gel: ['Nail gel', 'Warna gel atau Express Manicure yang cepat'], biab: 'Manikur BIAB',
    cards: ['Kuku', 'Pedicure', 'Bulu Mata', 'Layanan ke Rumah'], pediAll: 'Daftar harga pedicure',
    pedi: [['/id/pedicure-kerobokan', 'Harga pedicure', 'Kering atau basah, dengan atau tanpa warna gel'],
      ['/id/pedicure-kerobokan#dry-or-wet', 'Kering atau basah?', 'Tanpa rendam, atau rendam dengan perawatan kapalan dan tumit serta pijat'],
      ['/id/pedicure-kerobokan#good-to-know', 'Tangan dan kaki sekaligus', 'Chat kami dulu lewat WhatsApp supaya keduanya tersedia']],
  },
];

for (const P of PAGES) {
  const html = read(P.file);
  const hero = /<section class="hero-v2">[\s\S]*?<\/section>/.exec(html)?.[0];
  const css = /<style>\s*:root[\s\S]*?<\/style>/.exec(html)[0];

  test(`${P.file}: the first screen keeps the H1 line and its parts in page order`, () => {
    assert.ok(hero, 'the new first screen is there');
    assert.equal(count(html, '<section class="hero">'), 0, 'the old hero is gone');
    assert.equal(count(html, '<h1'), 1);
    assert.equal(count(hero, P.h1), 1, 'the H1 line and its home service link are unchanged');
    const order = ['class="hero-eyebrow"', 'class="hero-wordmark"', 'class="hero-title"', '<h1 class="hero-sub">', '<div class="hero-photos">', '<p class="hero-line" id="hero-line">', '<div class="hero-ctas">']
      .map((s) => hero.indexOf(s));
    assert.ok(order.every((i) => i > 0), 'every part is present');
    assert.deepEqual(order, [...order].sort((a, b) => a - b), 'studio name, H1, photos, rating and hours, buttons');
    const ctas = /<div class="hero-ctas">([\s\S]*?)<\/div>/.exec(hero)[1];
    assert.ok(ctas.includes(`<a class="btn-primary" href="${P.fresha}lollygagss-studio-kuta-utara-jl-persada-ii-no-4b-ntnu6pao/booking?menu=true&share=true&dppub=true" target="_blank" rel="noopener">${P.buttons[0]}</a>`), 'Book link unchanged');
    assert.ok(ctas.includes(`<a href="${P.p}/services" class="btn-secondary">${P.buttons[1]}</a>`));
  });

  test(`${P.file}: three photos, each one link with its label, in the right sizes and formats`, () => {
    const links = [...hero.matchAll(/<a class="hp hp-([a-z]+)" href="([^"]+)">\s*<picture class="hp-frame">([\s\S]*?)<\/picture>\s*<span class="hp-cap"><span class="hp-name">([^<]+)<span class="hp-arr" aria-hidden="true">→<\/span><\/span><span class="hp-desc">([^<]+)<\/span><\/span>\s*<\/a>/g)];
    assert.equal(links.length, 3);
    links.forEach(([, key, href, pic, name, desc], i) => {
      const [k, h, file, alt, label, text] = P.photos[i];
      assert.deepEqual([key, href, name, desc], [k, h, label, text]);
      const sources = [...pic.matchAll(/<source type="image\/(avif|webp)" srcset="([^"]+)" sizes="([^"]+)">/g)];
      assert.deepEqual(sources.map((s) => s[1]), ['avif', 'webp']);
      const img = /<img src="([^"]+)" srcset="([^"]+)" sizes="([^"]+)" width="(\d+)" height="(\d+)" alt="([^"]+)" decoding="async"( fetchpriority="high")?>/.exec(pic);
      assert.ok(img, `${key}: the img tag`);
      assert.equal(img[1], `/images/services/${file}-800w.jpg`);
      assert.deepEqual([+img[4], +img[5]], [1200, 1600], 'width and height set, 3:4');
      assert.equal(img[6], alt);
      assert.equal(Boolean(img[7]), key === 'biab', 'only the tall photo is high priority');
      assert.ok(!pic.includes('loading="lazy"'), 'first-screen photos are not lazy');
      const sizes = new Set([sources[0][3], sources[1][3], img[3]]);
      assert.equal(sizes.size, 1, 'one sizes value for the three formats');
      for (const set of [sources[0][2], sources[1][2], img[2]]) {
        const files = set.split(', ').map((s) => s.split(' '));
        assert.ok(files.length >= 4);
        for (const [url, w] of files) {
          assert.ok(existsSync(url.slice(1)), `missing ${url}`);
          assert.ok(url.includes(`/${file}-${w}.`), `${url} is the ${w} file`);
        }
      }
    });
    // Whole photos: every frame is the photos' own 3:4 shape.
    assert.match(css, /\.hp-frame \{[^}]*aspect-ratio:3 \/ 4;/);
    assert.equal(count(hero, 'object-position') + count(hero, 'style="'), 0, 'no hand-set crop');
  });

  test(`${P.file}: the tall photo is preloaded once, as AVIF, at the sizes the picture uses`, () => {
    const pre = [...html.matchAll(/<link rel="preload" as="image" type="image\/([a-z]+)"\s+href="[^"]+"\s+imagesrcset="([^"]+)"\s+imagesizes="([^"]+)"\s+fetchpriority="high">/g)];
    assert.equal(pre.length, 1);
    assert.equal(count(html, 'rel="preload" as="image"'), 1);
    const src = /<a class="hp hp-biab"[\s\S]*?<source type="image\/avif" srcset="([^"]+)" sizes="([^"]+)">/.exec(hero);
    assert.deepEqual([pre[0][1], pre[0][2], pre[0][3]], ['avif', src[1], src[2]]);
  });

  test(`${P.file}: the rating comes from the live feed, and with no feed the line shows the hours alone`, () => {
    assert.ok(hero.includes(`<p class="hero-line" id="hero-line"><span class="hero-line-part hero-line-rating" id="hero-rating" data-label="${P.label}" data-hold="★ 0.0 ${P.label} &nbsp;·&nbsp;"></span> <span class="hero-line-part">${P.hours}</span></p>`));
    // No rating is typed into the page: the span is empty until the feed answers.
    const text = hero.replace(/<[^>]+>/g, ' ');
    assert.doesNotMatch(text, /★|\b\d[.,]\d\b/, 'no typed rating in the visible text');
    assert.equal(count(html, "fetch('/api/reviews')"), 1, 'one request for the feed');
    // Its place is kept by an unseen stand-in, so nothing moves when the rating arrives.
    assert.match(css, /\.hero-line-rating \{ display:none; \}/);
    assert.match(css, /\.js \.hero-line-rating::before \{ content:attr\(data-hold\); visibility:hidden; \}/);
    assert.match(css, /\.js \.hero-line-rating\.is-live::before \{ content:none; \}/);
    assert.match(css, /\.js \.hero-line\.no-rating \.hero-line-rating \{ display:none; \}/);
    // Run the page's own function with a small fake page.
    const fn = /function renderHeroRating\(data\) \{[\s\S]*?\n  \}\n/.exec(html)[0];
    const run = (data) => {
      const mk = (attrs = {}) => {
        const el = { textContent: '', classes: [], kids: [], attrs: { ...attrs },
          setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; },
          append(...xs) { this.kids.push(...xs); } };
        el.classList = { add: (c) => el.classes.push(c) };
        return el;
      };
      const els = { 'hero-line': mk(), 'hero-rating': mk({ 'data-label': P.label }) };
      vm.runInNewContext(`${fn}; renderHeroRating(data);`, { document: { getElementById: (id) => els[id], createElement: () => mk() }, data });
      return els;
    };
    const live = run({ rating: 4.9, user_ratings_total: 86, reviews: [{}] });
    assert.deepEqual(live['hero-rating'].classes, ['is-live']);
    assert.deepEqual(live['hero-line'].classes, []);
    const [star, words] = live['hero-rating'].kids;
    assert.deepEqual([star.className, star.textContent, star.attrs['aria-hidden']], ['hero-line-star', '★', 'true']);
    assert.equal(words, ` 4.9 ${P.label} \u00a0·\u00a0`);
    for (const none of [null, {}, { rating: 0 }, { rating: 'x' }, { rating: 9 }]) {
      const off = run(none);
      assert.deepEqual(off['hero-rating'].kids, [], 'nothing written');
      assert.deepEqual(off['hero-rating'].classes, []);
      assert.deepEqual(off['hero-line'].classes, ['no-rating']);
    }
    assert.ok(html.includes('    renderHeroRating(reviewsData);\n  }'), 'called after the feed is tried');
    assert.ok(html.includes('if (reviewsData) { populateAllReviews(reviewsData); renderHeroRating(reviewsData); return; }'));
  });

  test(`${P.file}: phones hide "Feel Beautiful" and the hero Book Now; hover moves nothing when reduced motion is set`, () => {
    assert.match(css, /\.hero-v2 \.hero-eyebrow, \.hero-v2 \.hero-title \{ display:none; \}/);
    assert.match(css, /@media\(max-width:768px\) \{ \.hero-v2 \.hero-ctas \.btn-primary \{ display:none; \} \}/);
    assert.match(css, /@media\(min-width:1000px\) \{[\s\S]*?\.hero-v2 \.hero-title \{ display:block;/);
    assert.match(css, /\.hp-arr, \.hp-desc \{ display:none; \}/, 'phones: name and rose line only');
    assert.match(css, /\.hp:hover \.hp-frame img \{ transform:scale\(1\.04\); \}/);
    assert.match(css, /@media\(prefers-reduced-motion:reduce\) \{\s*\.hp-frame img, \.hp-arr \{ transition:none; \}\s*\.hp:hover \.hp-frame img, \.hp:hover \.hp-arr \{ transform:none; \}\s*\}/);
    assert.ok(!hero.includes('\u2014'), 'no em dash');
  });

  test(`${P.file}: laptops line the Nail Art label up with the BIAB label`, () => {
    // Shared rows (subgrid): the BIAB photo fills rows 1 to 3 and ends where the Nail Art photo ends,
    // and both labels start in row 4, so the two names and rose lines sit on one line.
    const block = /@supports \(grid-template-rows:subgrid\) \{[\s\S]*?\n {6}\}/.exec(css)?.[0];
    assert.ok(block, 'the subgrid rules');
    assert.match(block, /\.hero-photos \{ grid-template-rows:repeat\(4,auto\); row-gap:0; \}/);
    assert.match(block, /\.hp \{ display:grid; grid-template-rows:subgrid; \}/);
    assert.match(block, /\.hp-biab \{ grid-area:1 \/ 1 \/ 5 \/ 2; \}/);
    assert.match(block, /\.hp-biab \.hp-frame \{ grid-row:1 \/ 4; align-self:end; \}/);
    assert.match(block, /\.hp-biab \.hp-cap \{ grid-row:4; \}/);
    assert.match(block, /\.hp-lash \{ grid-area:1 \/ 2 \/ 3 \/ 3; \}/);
    assert.match(block, /\.hp-art \{ grid-area:3 \/ 2 \/ 5 \/ 3; align-self:auto; \}/);
    // Same name size on all three, or the rose lines would sit a few pixels apart.
    assert.match(block, /\.hp-lash \.hp-name, \.hp-art \.hp-name \{ font-size:20px; \}/);
    // Narrow laptops: side photos show the name and rose line only, so no label runs to three lines.
    assert.match(css, /@media\(min-width:1000px\) and \(max-width:1199px\) \{\s*@supports \(grid-template-rows:subgrid\) \{[\s\S]*?\.hp-lash \.hp-desc, \.hp-art \.hp-desc \{ display:none; \}/);
    // The frames stay 3:4: lining up moves the photos, it does not crop them.
    assert.doesNotMatch(block, /aspect-ratio|object-position/);
  });

  test(`${P.file}: the Nails card starts with the gel manicure row`, () => {
    const start = html.indexOf('<div id="page-home"');
    const home = html.slice(start, html.indexOf('<div id="page-', start + 10));
    const card = /<div class="sv-card">([\s\S]*?)<\/div>\s*<a class="sv-all"/.exec(home)[1];
    const rows = [...card.matchAll(/<a class="sv-row" href="([^"]+)"><span class="sv-row-t"><span class="sv-row-name">([^<]+)<\/span><span class="sv-row-cap">([^<]+)<\/span><\/span><span class="sv-arr" aria-hidden="true">→<\/span><\/a>/g)];
    // Three rows since 25 Dec: pedicures moved to a card of their own.
    assert.equal(rows.length, 3);
    assert.deepEqual([rows[0][1], rows[0][2], rows[0][3]], [`${P.p}/manicure-kerobokan`, ...P.gel]);
    assert.deepEqual([rows[1][1], rows[1][2]], [`${P.p}/biab-manicure-kerobokan`, P.biab]);
    assert.deepEqual(rows.slice(2).map((r) => r[1]), [`${P.p}/nail-art-kerobokan`]);
  });

  test(`${P.file}: Studio Services is four cards, with pedicures in a card of their own`, () => {
    const start = html.indexOf('<div id="page-home"');
    const home = html.slice(start, html.indexOf('<div id="page-', start + 10));
    const grid = home.slice(home.indexOf('<div class="sv-grid reveal-stagger">'), home.indexOf('</section>', home.indexOf('<div class="sv-grid reveal-stagger">')));
    const cards = [...grid.matchAll(/<div class="(sv-card[^"]*)">\s*<div class="sv-num">(\d\d)<\/div>\s*<h3 class="sv-title">([^<]+)<\/h3>/g)].map((m) => [m[1], m[2], m[3]]);
    assert.deepEqual(cards.map((c) => [c[0], c[1]]), [['sv-card', '01'], ['sv-card sv-deep', '02'], ['sv-card sv-rose', '03'], ['sv-card sv-blush', '04']]);
    assert.deepEqual(cards.map((c) => c[2]), P.cards);
    // Three rows in every card, each a link with a name and a line under it.
    const rowRe = /<a class="sv-row" href="([^"]+)"><span class="sv-row-t"><span class="sv-row-name">([^<]+)<\/span><span class="sv-row-cap">([^<]+)<\/span><\/span><span class="sv-arr" aria-hidden="true">→<\/span><\/a>/g;
    const parts = grid.split('<div class="sv-card').slice(1);
    assert.equal(parts.length, 4);
    for (const part of parts) assert.equal([...part.matchAll(rowRe)].length, 3);
    const pedi = [...parts[1].matchAll(rowRe)].map((m) => [m[1], m[2], m[3]]);
    assert.deepEqual(pedi, P.pedi);
    assert.ok(parts[1].includes(`<a class="sv-all" href="${P.p}/services#pedicures">${P.pediAll} →</a>`));
    // Home Service kept its words, rows and link; it is the fourth card, not a band.
    assert.ok(!html.includes('sv-band'));
    assert.match(parts[3], new RegExp(`<p class="sv-desc">[^<]+</p>\\s*<div class="sv-list">[\\s\\S]*<a class="sv-all" href="${P.p}/home-service-bali">`));
    // The anchors the new rows point at exist.
    const pediPage = read(P.p ? 'id/pedicure-kerobokan.html' : 'pedicure-kerobokan.html');
    for (const id of ['dry-or-wet', 'good-to-know']) assert.ok(pediPage.includes(`id="${id}"`), id);
    assert.ok(read(P.p ? 'id/services.html' : 'services.html').includes('id="pedicures"'));
    // Colours: white text on the dark rose, dark text on the blush; rows stay at least 44 px tall.
    assert.match(css, /\.sv-card\.sv-deep \{ background:var\(--rose-dark\); \}/);
    assert.match(css, /\.sv-card\.sv-blush \{ background:var\(--blush\); color:var\(--black\); \}/);
    assert.match(css, /\.sv-blush \.sv-row \{ min-height:56px;/);
  });
}

test('BIAB guide: the "shorter ride" sentence is gone and the travel times stay', () => {
  const html = read('journal/biab-bali.html');
  assert.ok(!html.includes('shorter ride than crossing their own suburb'));
  assert.ok(html.includes('about fifteen minutes from Seminyak and Legian, and thirty or more from Canggu, depending on traffic.\n'));
});
