// Freshness and AI discoverability guards: article dates, sitemap dates,
// the Organization type, llms.txt and the IndexNow key file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileToUrl, readSitemap, INDEXNOW_KEY } from '../scripts/site-pages.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
process.chdir(ROOT);

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
const htmlFiles = execFileSync('git', ['ls-files', '*.html'], { encoding: 'utf8' })
  .split('\n').filter(Boolean);
const { entries } = readSitemap();
const lastmod = Object.fromEntries(entries.map((e) => [e.loc, e.lastmod]));

test('every sitemap URL has a lastmod date and a file behind it', () => {
  const urls = new Set(htmlFiles.map(fileToUrl));
  for (const e of entries) {
    assert.match(e.lastmod ?? '', /^\d{4}-\d{2}-\d{2}$/, `${e.loc} lastmod`);
    assert.ok(urls.has(e.loc), `${e.loc} has no HTML file`);
  }
});

for (const file of htmlFiles.filter((f) => f.startsWith('journal/'))) {
  test(`${file}: dateModified present, matches sitemap and the visible Updated line`, () => {
    const html = readFileSync(file, 'utf8');
    const pub = /"datePublished"\s*:\s*"([^"]+)"/.exec(html)?.[1];
    const mod = /"dateModified"\s*:\s*"([^"]+)"/.exec(html)?.[1];
    assert.ok(pub, 'datePublished missing');
    assert.ok(mod, 'dateModified missing');
    assert.ok(mod >= pub, 'dateModified is before datePublished');
    assert.equal(lastmod[fileToUrl(file)], mod, 'sitemap lastmod differs from dateModified');
    const shown = /Updated <span>([^<]+)<\/span>/.exec(html)?.[1];
    assert.equal(shown, `${MONTHS[Number(mod.slice(5, 7)) - 1]} ${mod.slice(0, 4)}`, 'visible Updated line');
  });
}

test('the studio is typed as an Organization on every page that describes it', () => {
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    if (!html.includes('"@id": "https://lollygagss.id/#studio"')) continue;
    if (!/"@type"\s*:\s*\["BeautySalon", "NailSalon"/.test(html)) continue;
    assert.ok(html.includes('"@type": ["BeautySalon", "NailSalon", "Organization"]'), file);
  }
});

test('llms.txt exists with a title and links only to sitemap pages or known outside sites', () => {
  const txt = readFileSync('llms.txt', 'utf8');
  assert.match(txt, /^# Lollygagss Studio\n/);
  const sitemapUrls = new Set(entries.map((e) => e.loc));
  for (const [, url] of txt.matchAll(/\]\((https:\/\/lollygagss\.id[^)]*)\)/g)) {
    assert.ok(sitemapUrls.has(url), `llms.txt links to ${url}, not in the sitemap`);
  }
});

test('IndexNow key file is at the site root and holds the key', () => {
  const path = `${INDEXNOW_KEY}.txt`;
  assert.ok(existsSync(path));
  assert.equal(readFileSync(path, 'utf8').trim(), INDEXNOW_KEY);
});

// schema.org allows inLanguage on CreativeWork types (Article here), not on
// LocalBusiness or Service nodes. Removed from the ID pages in ab61e1b and the
// services Service blocks in v2.60; this keeps it from coming back.
test('every ld+json block parses and only Article nodes use inLanguage', () => {
  const isArticle = (t) => (Array.isArray(t) ? t : [t]).includes('Article');
  const walk = (node, where, file) => {
    if (Array.isArray(node)) return node.forEach((n, i) => walk(n, `${where}[${i}]`, file));
    if (!node || typeof node !== 'object') return;
    if ('inLanguage' in node) {
      assert.ok(isArticle(node['@type']),
        `${file} ${where}: inLanguage on @type ${JSON.stringify(node['@type'])}`);
    }
    for (const [k, v] of Object.entries(node)) walk(v, `${where}.${k}`, file);
  };
  let blocks = 0;
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    for (const [, body] of html.matchAll(re)) {
      blocks += 1;
      let data;
      assert.doesNotThrow(() => { data = JSON.parse(body); }, `${file}: ld+json block ${blocks} does not parse`);
      walk(data, '$', file);
    }
  }
  assert.ok(blocks > 0, 'no ld+json blocks found');
});

// v2.65: the services FAQ. Each page carries one FAQPage block with six
// questions, and every name and answer matches the visible .faq-q and .faq-a
// text word for word (entities decoded, white space collapsed). v2.84: the
// questions fold open (<details>), so each .faq-q is an <h3> in a <summary>.
for (const file of ['services.html', 'id/services.html']) {
  test(`${file}: FAQPage has six questions that match the visible FAQ`, () => {
    const html = readFileSync(file, 'utf8');
    const decode = (s) => s.replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ').trim();
    const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    const faqs = [...html.matchAll(re)].map(([, b]) => JSON.parse(b))
      .filter((d) => d['@type'] === 'FAQPage');
    assert.equal(faqs.length, 1, `${file}: expected one FAQPage block`);
    const ld = faqs[0].mainEntity.map((q) => [q.name, q.acceptedAnswer.text]);
    assert.equal(ld.length, 6, `${file}: expected six questions`);
    const qs = [...html.matchAll(/<h3 class="faq-q">([\s\S]*?)<\/h3>/g)].map((m) => decode(m[1]));
    const as = [...html.matchAll(/<div class="faq-a">([\s\S]*?)<\/div>/g)].map((m) => decode(m[1]));
    assert.deepEqual(qs.map((q, i) => [q, as[i]]), ld, `${file}: visible FAQ and FAQPage differ`);
  });
}

// v2.70: every page with a footer links to the service landing pages in its
// own language (journal articles: the English ones). v2.73 added the manicure
// page, first in the list.
const SERVICE_LINKS = {
  en: ['/manicure-kerobokan', '/biab-manicure-kerobokan', '/nail-art-kerobokan', '/pedicure-kerobokan',
    '/lash-extensions-kerobokan', '/nail-salon-kerobokan'],
  id: ['/id/manicure-kerobokan', '/id/biab-manicure-kerobokan', '/id/nail-art-kerobokan', '/id/pedicure-kerobokan',
    '/id/lash-extensions-kerobokan', '/id/salon-kuku-kerobokan'],
};
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  const footer = /<footer[\s\S]*?<\/footer>/.exec(html)?.[0];
  if (!footer) continue;
  test(`${file}: footer links to all six service pages, the manicure page first`, () => {
    const lang = file.startsWith('id/') ? 'id' : 'en';
    for (const href of SERVICE_LINKS[lang]) {
      assert.ok(footer.includes(`href="${href}"`), `footer missing ${href}`);
    }
    const label = lang === 'id' ? 'Nail Gel dan Manicure' : 'Manicure';
    const at = SERVICE_LINKS[lang].map((href) => footer.indexOf(`href="${href}"`));
    assert.equal(at[0], Math.min(...at), 'manicure link comes first');
    assert.ok(footer.includes(`<a href="${SERVICE_LINKS[lang][0]}">${label}</a>`), 'manicure link text');
  });
}

// v2.71: the home page service block. Each home page links, inside #page-home,
// to the service pages, the two lash guides and the home service page in its
// own language, and the loose line of links from v2.70 is gone.
for (const [file, p, salon] of [['index.html', '', '/nail-salon-kerobokan'], ['id/index.html', '/id', '/id/salon-kuku-kerobokan']]) {
  test(`${file}: the home section links to every service page, guide and home service anchor`, () => {
    const html = readFileSync(file, 'utf8');
    const start = html.indexOf('<div id="page-home"');
    const next = html.indexOf('<div id="page-', start + 10);
    assert.ok(start >= 0 && next > start, '#page-home found');
    const home = html.slice(start, next);
    for (const href of [`${p}/biab-manicure-kerobokan`, `${p}/nail-art-kerobokan`, `${p}/pedicure-kerobokan`,
      `${p}/lash-extensions-kerobokan`, '/journal/lash-classic-volume-style-bali', '/journal/lash-extensions-bali-humidity',
      `${p}/home-service-bali`, `${p}/home-service-bali#services`, `${p}/home-service-bali#pricing`,
      `${p}/home-service-bali#how-to-book`, salon]) {
      assert.ok(home.includes(`href="${href}"`), `missing ${href}`);
    }
    assert.ok(!html.includes('More on each service:') && !html.includes('Selengkapnya tentang tiap layanan:'));
  });
}

// v2.71: home service stops at 10 km. "10 to 15 minutes" (travel time to the
// studio) is a different fact and is allowed.
test('no sitemap page and not llms.txt offers home service past 10 km', () => {
  const inSitemap = new Set(entries.map((e) => e.loc));
  for (const file of [...htmlFiles.filter((f) => inSitemap.has(fileToUrl(f))), 'llms.txt']) {
    const hit = /15 ?km|10–15|10 (?:to|sampai) 15(?! (?:minutes|menit))/.exec(readFileSync(file, 'utf8'));
    assert.equal(hit, null, `${file}: "${hit?.[0]}"`);
  }
});
