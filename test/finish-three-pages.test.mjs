// v2.75: the manicure, pedicure and home service pages finished in both
// languages. The pedicure and home service pages get the manicure page's star
// rating line and review order; all six files get real headings in Good to
// Know / Who Comes, a line under the reviews that says how they are chosen,
// and the wording from the December keyword research. The pedicure pages show
// real photos, and the Classic card says that French tips cost extra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const read = (f) => readFileSync(ROOT + f, 'utf8');
const decode = (s) => s
  .replace(/<[^>]+>/g, '')
  .replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();
const ldBlock = (html, type) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map((m) => JSON.parse(m[1])).find((o) => [].concat(o['@type']).includes(type));

const TRAVEL = {
  en: 'We are on a quiet side street just off Teuku Umar Barat in Kerobokan Kelod. Seminyak is ten to fifteen minutes away by scooter or car, Denpasar about fifteen, and Kuta or Legian fifteen to twenty, depending on traffic.',
  id: 'Kami di jalan kecil yang tenang, masuk sedikit dari Teuku Umar Barat di Kerobokan Kelod. Dari Denpasar sekitar lima belas menit, dari Seminyak sepuluh sampai lima belas menit, dan dari Kuta atau Legian lima belas sampai dua puluh menit naik motor atau mobil, tergantung lalu lintas.',
};
const NOTE = {
  nails: { en: "Google's most relevant reviews. Those that mention nails are shown first.", id: 'Ulasan paling relevan dari Google. Yang menyebut kuku ditampilkan lebih dulu.' },
  both: { en: "Google's most relevant reviews. Those that mention nails or lashes are shown first.", id: 'Ulasan paling relevan dari Google. Yang menyebut kuku atau bulu mata ditampilkan lebih dulu.' },
};
const RATING = {
  en: { count: '86 Google reviews', aria: 'Rated 5.0 out of 5, 86 Google reviews. See reviews on this page' },
  id: { count: '86 ulasan Google', aria: 'Rating 5.0 dari 5, 86 ulasan Google. Lihat ulasan di halaman ini' },
};

// kind: which reviews go first. titles: the Good to Know / Who Comes headings, in order. faq: number of questions.
const PAGES = [
  { file: 'manicure-kerobokan.html', lang: 'en', kind: 'nails', faq: 10,
    titles: ['Mani Pedi Together', 'Nail Art on Top', 'Clean Tools', 'Coming From Seminyak, Kuta or Denpasar'] },
  { file: 'id/manicure-kerobokan.html', lang: 'id', kind: 'nails', faq: 10,
    titles: ['Meni Pedi Sekaligus', 'Tambah Nail Art', 'Alat yang Bersih', 'Nail Gel Dekat Denpasar dan Seminyak'] },
  { file: 'pedicure-kerobokan.html', lang: 'en', kind: 'nails', faq: 10, copied: true,
    titles: ['Gel on Your Toes', 'Clean Tools', 'Hands and Feet Together', 'Coming From Seminyak, Kuta or Denpasar'] },
  { file: 'id/pedicure-kerobokan.html', lang: 'id', kind: 'nails', faq: 10, copied: true,
    titles: ['Nail Gel Kaki', 'Alat yang Bersih', 'Tangan dan Kaki Sekaligus', 'Pedicure Dekat Denpasar dan Seminyak'] },
  { file: 'home-service-bali.html', lang: 'en', kind: 'both', faq: 15, copied: true,
    titles: ['Your technician', 'Clean tools', 'What you need'] },
  { file: 'id/home-service-bali.html', lang: 'id', kind: 'both', faq: 15, copied: true,
    titles: ['Teknisi Anda', 'Kebersihan alat', 'Yang perlu disiapkan'] },
];

// Runs the page's own review script with a small fake page and a made-up feed, as test/manicure.test.mjs does.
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
// The shape of the live feed on 24 Dec 2026: 1 lashes only, 2 nails, 3 lashes and nails, 4 nails, 5 nails.
const R1 = review('One', 'My eyelash extensions turned out flawless and the lash artist was so gentle.');
const R2 = review('Two', 'I am beyond happy with my nails, every detail is done with so much care.');
const R3 = review('Three', 'First I got my eyelashes done, then I came back for a BIAB nails treatment.');
const R4 = review('Four', 'I needed a last minute removal and my nail lady was amazing and super quick.');
const R5 = review('Five', 'Always fall in love with the nail art results here, the studio vibe is great.');
const OTHER = review('Other', 'Such a friendly place with a lovely calm atmosphere, I will be back again.');
const OTHER2 = review('Other two', 'Easy to find, easy to park and everyone was welcoming from start to finish.');
const feedOf = (...reviews) => ({ rating: 5, user_ratings_total: 86, reviews });

for (const P of PAGES) {
  const html = read(P.file);
  const main = html.slice(html.indexOf('<main>'), html.indexOf('</main>'));

  test(`${P.file}: Good to Know / Who Comes titles are h3 headings, in order`, () => {
    assert.ok(!main.includes('<p class="hs-who-k">'), 'no title left as a paragraph');
    const titles = [...main.matchAll(/<div class="hs-who-b"><h3 class="hs-who-k">([^<]+)<\/h3><p class="hs-who-t">/g)].map((m) => decode(m[1]));
    assert.deepEqual(titles, P.titles);
    assert.match(html, /h3\.hs-who-k \{ font-weight:400; \}/, 'the heading keeps the label look');
  });

  test(`${P.file}: the line under the reviews says how they are chosen, and starts hidden`, () => {
    const note = /<p class="hs-under" id="hsReviewsNote" hidden>([^<]+)<\/p>/.exec(main);
    assert.ok(note, 'note present and hidden');
    assert.equal(decode(note[1]), NOTE[P.kind][P.lang]);
    assert.equal(html.split('id="hsReviewsNote"').length - 1, 1);
  });

  test(`${P.file}: rating line is empty in the HTML, with no typed rating or count`, () => {
    assert.ok(main.includes('<div class="mn-rating" id="mnRating"></div>'));
    assert.ok(main.indexOf('id="mnRating"') > main.indexOf('class="lp-cta-row"'), 'under the hero buttons');
    assert.ok(main.indexOf('id="mnRating"') < main.indexOf('class="jump"'), 'above the jump buttons');
    assert.doesNotMatch(main, /\b5[.,]0\b|\d+ (?:Google reviews|reviews|ulasan)|★/);
    assert.ok(!html.includes('—'), 'no em dash');
    if (P.copied) {
      const man = read(P.lang === 'id' ? 'id/manicure-kerobokan.html' : 'manicure-kerobokan.html');
      for (const rule of ['.mn-rating { min-height:20px; margin-top:18px; }', '.mn-stars { color:var(--rose); font-size:16px; letter-spacing:3px; }',
        '.mn-score { font-weight:500; }', '.mn-count { text-decoration:underline; text-underline-offset:3px; }',
        '.mn-rating { min-height:44px; margin-top:6px; }', '.mn-rating + .jump { margin-top:12px; }']) {
        assert.ok(man.includes(rule) && html.includes(rule), `same rule as the manicure page: ${rule}`);
      }
    }
  });

  test(`${P.file}: rating line, strip, cards and note come from one feed`, async () => {
    const { mnRating, hsRating, hsReviews, hsReviewsNote } = await runReviews(html, feedOf(R1, R2));
    assert.equal(mnRating.children.length, 1);
    const a = mnRating.children[0];
    assert.equal(a.href, '#reviews');
    assert.equal(a.attrs['aria-label'], RATING[P.lang].aria);
    assert.deepEqual(a.children.map((c) => c.textContent), ['★★★★★', '5.0', RATING[P.lang].count]);
    assert.equal(a.children[0].attrs['aria-hidden'], 'true');
    assert.equal(hsRating.hidden, false);
    assert.equal(hsReviews.hidden, false);
    assert.equal(hsReviewsNote.hidden, false);
  });

  test(`${P.file}: an empty or failed feed shows no line, no cards and no note`, async () => {
    for (const feed of [feedOf(), { rating: 0, user_ratings_total: 0, reviews: [] }, { error: 'x' }, null]) {
      const { mnRating, hsRating, hsReviews, hsReviewsNote } = await runReviews(html, feed);
      assert.equal(mnRating.children.length, 0);
      assert.equal(hsReviews.children.length, 0);
      assert.equal(hsRating.hidden, true);
      assert.equal(hsReviews.hidden, true);
      assert.equal(hsReviewsNote.hidden, true);
    }
  });

  test(`${P.file}: review order for this page`, async () => {
    const live = (await runReviews(html, feedOf(R1, R2, R3, R4, R5))).names;
    if (P.kind === 'nails') {
      assert.deepEqual(live, ['Two', 'Three'], 'nail reviews before the lash one');
      assert.deepEqual((await runReviews(html, feedOf(R1, OTHER, R2))).names, ['Two', 'One'], 'others fill the gap in feed order');
    } else {
      assert.deepEqual(live, ['One', 'Two'], 'lashes count too on the home service page');
      assert.deepEqual((await runReviews(html, feedOf(OTHER, R1, R2))).names, ['One', 'Two'], 'nail and lash reviews before the rest');
      for (const word of ['lash', 'Lashes', 'eyelash', 'eyelashes', 'bulu mata']) {
        const r = review('Word', `Everything about this ${word} visit was lovely and I will be back soon.`);
        assert.equal((await runReviews(html, feedOf(OTHER, r))).names[0], 'Word', word);
      }
    }
    assert.deepEqual((await runReviews(html, feedOf(OTHER, OTHER2))).names, ['Other', 'Other two'], 'no match: feed order');
    if (P.file.includes('manicure')) return; // the manicure pages keep their own word list (test/manicure.test.mjs)
    for (const word of ['nails', 'MANICURE', 'manikur', 'Pedicure', 'pedikur', 'BIAB', 'kukunya', 'kaki', 'kutek', 'gel']) {
      const r = review('Word', `Everything about this ${word} visit was lovely and I will be back soon.`);
      assert.equal((await runReviews(html, feedOf(OTHER, r))).names[0], 'Word', word);
    }
  });

  test(`${P.file}: FAQPage JSON-LD equals the ${P.faq} visible questions`, () => {
    const ld = ldBlock(html, 'FAQPage');
    const visible = [...main.matchAll(/<details class="faq-item"( open)?>\s*<summary><h3 class="faq-q">([\s\S]*?)<\/h3><\/summary>\s*<div class="faq-a">([\s\S]*?)<\/div>\s*<\/details>/g)];
    assert.equal(visible.length, P.faq);
    assert.deepEqual(visible.map((m) => [decode(m[2]), decode(m[3])]), ld.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]));
  });
}

test('travel card: the same text on the manicure and pedicure pages, in each language', () => {
  for (const [lang, files] of [['en', ['manicure-kerobokan.html', 'pedicure-kerobokan.html']], ['id', ['id/manicure-kerobokan.html', 'id/pedicure-kerobokan.html']]]) {
    for (const f of files) assert.equal(read(f).split(`<p class="hs-who-t">${TRAVEL[lang]}</p>`).length - 1, 1, f);
  }
});

test('Indonesian manicure and pedicure pages use the price list words: teknisi, Pelepasan Gel, vila', () => {
  for (const f of ['id/manicure-kerobokan.html', 'id/pedicure-kerobokan.html']) {
    const html = read(f);
    assert.doesNotMatch(html, /technician/i, `${f}: teknisi`);
    assert.ok(!html.includes('Gel Removal'), `${f}: Pelepasan Gel`);
    assert.doesNotMatch(html, /\bvilla\b/i, `${f}: vila`);
  }
});

test('pedicure pages: new intro and heading, real photos, and the French tips note on the Classic card only', () => {
  const simple = /class="svc-name">Nail Art: Simple<[\s\S]*?class="svc-price" data-idr="(\d+)"/.exec(read('services.html'));
  assert.equal(+simple[1], 150000, 'Nail Art: Simple on the services page');
  for (const [f, h2, note, intro] of [
    ['pedicure-kerobokan.html', 'Pedicure Prices',
      'Shown with gel colour and French tips. French tips are nail art and cost extra, from <span data-idr="150000">Rp 150.000</span>.',
      'Express is a quick dry pedicure. Classic is a wet pedicure, with a warm foot soak, callus and heel care, and a foot and calf massage. Either can be a gel pedicure, finished in the colour you choose.'],
    ['id/pedicure-kerobokan.html', 'Harga Pedicure',
      'Foto: warna gel dengan French tips. French tips adalah nail art dan dikenakan biaya terpisah, mulai <span data-idr="150000">Rp 150.000</span>.', null],
  ]) {
    const html = read(f);
    const main = html.slice(html.indexOf('<main>'), html.indexOf('</main>'));
    assert.ok(main.includes(`<h2 class="section-title">${h2}</h2>`), `${f}: ${h2}`);
    if (intro) assert.ok(main.includes(intro), `${f}: intro`);
    const cards = main.slice(main.indexOf('<div class="hs-menu pd-menu">')).split('<div class="hs-menu-card">').slice(1, 3);
    assert.ok(cards[0].includes('pedicure-white-gel-kerobokan-800w.jpg') && !cards[0].includes('pd-photo-note'), `${f}: Express card, no note`);
    assert.ok(cards[1].includes('pedicure-french-tips-kerobokan-800w.jpg'), `${f}: Classic card photo`);
    assert.ok(cards[1].includes(`<p class="pd-photo-note">${note}</p>`), `${f}: Classic card note`);
    assert.equal(html.split('pd-photo-note">').length - 1, 1, `${f}: one note`);
    assert.doesNotMatch(html, /pedicure-(?:basin|express-dry|classic-soak)-kerobokan/, `${f}: no generated picture`);
  }
});

test('home service pages: new description, intro and headings, the white gel photo, no note', () => {
  for (const [f, desc, parts] of [
    ['home-service-bali.html',
      'Home service nails and eyelash extensions at your villa, home or hotel in Bali. Nail art, manicures and pedicures by our Kerobokan studio. Ask on WhatsApp.',
      ['<h1 class="section-title">Home Service Nails and Lashes in Bali</h1>',
        '<p class="section-intro">Home service nails and eyelash extensions at your villa, home or hotel in Bali: gel manicures, dry pedicures and nail art, done by the same technicians who work in our Kerobokan studio. We bring the tools, lamps and products.</p>',
        '<p class="section-intro">The same services at the same prices as in the studio, from a mani pedi to a full set of eyelash extensions.</p>',
        '<h3 class="hs-menu-title">Eyelash Extensions</h3>']],
    ['id/home-service-bali.html',
      'Home service nail art, nail gel dan eyelash extension di vila, rumah atau hotel Anda di Bali. Manikur, pedikur kering dan bulu mata. Tanya via WhatsApp.',
      ['<h1 class="section-title">Home Service Nail Art dan Eyelash Extension di Bali</h1>',
        '<p class="section-intro">Home service nail art, nail gel dan eyelash extension di vila, rumah atau hotel Anda di Bali, dikerjakan oleh teknisi yang sama dengan di studio kami di Kerobokan. Kami membawa semua alat, lampu dan produk.</p>',
        '<p class="section-intro">Layanan dan harga yang sama dengan di studio: meni pedi, nail art panggilan dan eyelash extension, semuanya bisa di tempat Anda.</p>',
        '<h3 class="hs-menu-title">Eyelash Extension</h3>']],
  ]) {
    const html = read(f);
    assert.equal(html.split(`content="${desc}"`).length - 1, 3, `${f}: description, og and twitter`);
    assert.ok(desc.length <= 160, `${f}: description length ${desc.length}`);
    for (const p of parts) assert.equal(html.split(p).length - 1, 1, `${f}: ${p.slice(0, 60)}`);
    assert.ok(html.includes('/images/services/pedicure-white-gel-kerobokan-800w.jpg'), `${f}: Feet card photo`);
    assert.ok(!html.includes('pd-photo-note'), `${f}: no photo note`);
    assert.doesNotMatch(html, /pedicure-express-dry-kerobokan/, `${f}: no generated Feet picture`);
  }
});
