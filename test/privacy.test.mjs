// v2.88 (Jan 2027): the privacy page in both languages, and the one link to it
// beside the copyright line on every page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readSitemap } from '../scripts/site-pages.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(ROOT, f), 'utf8');

function htmlFiles(dir = ROOT) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...htmlFiles(p));
    else if (name.endsWith('.html')) out.push(relative(ROOT, p));
  }
  return out.sort();
}

const PAGES = [
  {
    file: 'privacy.html', lang: 'en', url: 'https://lollygagss.id/privacy', twin: '/id/privacy', h1: 'Privacy',
    h2: ['What we keep and why', 'This website', 'Who we share it with', 'How long we keep it', 'Your choices'],
    says: ['We never sell your details.', 'including AI tools', 'answer within three days'],
  },
  {
    file: 'id/privacy.html', lang: 'id', url: 'https://lollygagss.id/id/privacy', twin: '/privacy', h1: 'Privasi',
    h2: ['Apa yang kami simpan dan alasannya', 'Website ini', 'Dengan siapa kami membagikannya', 'Berapa lama kami menyimpannya', 'Pilihan Anda'],
    says: ['Kami tidak pernah menjual data Anda.', 'termasuk alat AI', 'menjawab dalam tiga hari'],
  },
];

for (const p of PAGES) {
  test(`${p.file}: headings, approved lines, noindex, canonical and language link`, () => {
    const html = read(p.file);
    const main = /<main id="main">[\s\S]*?<\/main>/.exec(html)[0];
    assert.ok(html.includes(`<html lang="${p.lang}">`));
    assert.deepEqual([...html.matchAll(/<h1[^>]*>([^<]*)<\/h1>/g)].map((m) => m[1]), [p.h1]);
    assert.deepEqual([...main.matchAll(/<h2>([^<]*)<\/h2>/g)].map((m) => m[1]), p.h2);
    for (const line of p.says) assert.ok(main.includes(line), line);
    assert.ok(main.includes('href="mailto:hello@lollygagss.id"'));
    assert.match(main, /href="https:\/\/wa\.me\/6285121950351\?text=/);
    assert.ok(html.includes('<meta name="robots" content="noindex, follow">'));
    assert.ok(html.includes(`<link rel="canonical" href="${p.url}">`));
    assert.ok(html.includes(`<meta property="og:url" content="${p.url}">`));
    assert.doesNotMatch(html, /hreflang=|application\/ld\+json/);
    assert.ok(html.includes(`class="lang-btn" href="${p.twin}"`), 'language button');
    assert.doesNotMatch(html, /nav-journal"[^>]*class="active"/, 'no current menu item');
  });
}

test('the privacy pages stay out of the sitemap and llms.txt', () => {
  const { xml, entries } = readSitemap(join(ROOT, 'sitemap.xml'));
  assert.equal(entries.length, 24);
  assert.doesNotMatch(xml, /privacy/);
  assert.doesNotMatch(read('llms.txt'), /privacy/);
});

test('every page with a copyright line has one privacy link right after it, in its own language', () => {
  const pages = htmlFiles().filter((f) => f !== '404.html');
  assert.equal(pages.length, 27);
  for (const f of pages) {
    const html = read(f);
    const [href, label] = f.startsWith('id/') ? ['/id/privacy', 'Privasi'] : ['/privacy', 'Privacy'];
    assert.equal((html.match(/class="footer-privacy"/g) || []).length, 1, f);
    assert.match(html, new RegExp(`(?:©|&copy;)[^<]*</p>\\s*<a class="footer-privacy" href="${href}">${label}</a>`), f);
  }
});
