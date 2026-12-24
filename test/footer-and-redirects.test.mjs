// v2.86 (25 Dec 2026): the copyright line carries no year, /service lands on
// /services, and the BIAB guide's title is the one Simon approved.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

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

const ALL = htmlFiles();
// The error page has no footer, so no copyright line.
const PAGES = ALL.filter((f) => f !== '404.html');
const COPYRIGHT = /(?:©|&copy;)[^<]*/g;

test('every page has one copyright line, and none carries a year', () => {
  assert.equal(PAGES.length, 25);
  assert.doesNotMatch(read('404.html'), /©|&copy;/);
  for (const f of PAGES) {
    const lines = read(f).match(COPYRIGHT) || [];
    assert.equal(lines.length, 1, `${f}: expected one copyright line, found ${lines.length}`);
    assert.doesNotMatch(lines[0], /\d{4}/, `${f}: "${lines[0]}" carries a year`);
  }
});

test('the copyright line reads the same as before, less the year', () => {
  for (const f of PAGES) {
    const line = read(f).match(COPYRIGHT)[0].replace('&copy;', '©');
    if (f === 'links.html') assert.equal(line, '© Lollygagss Studio &middot; Kerobokan, Bali');
    else assert.equal(line, '© Lollygagss Studio. Bali, Indonesia.', f);
  }
});

test('/service and /id/service redirect for good to the services pages', () => {
  const { redirects, rewrites } = JSON.parse(read('vercel.json'));
  const find = (source) => redirects.filter((r) => r.source === source);
  assert.deepEqual(find('/service'), [{ source: '/service', destination: '/services', permanent: true }]);
  assert.deepEqual(find('/id/service'), [{ source: '/id/service', destination: '/id/services', permanent: true }]);
  // The targets are real pages, and nothing else claims the old addresses.
  for (const f of ['services.html', 'id/services.html']) assert.ok(PAGES.includes(f), f);
  for (const f of ['service.html', 'id/service.html']) assert.ok(!PAGES.includes(f), f);
  for (const r of rewrites) assert.ok(!['/service', '/id/service'].includes(r.source));
});

test('BIAB guide: the new title in its four places, the heading and byline as they were', () => {
  const html = read('journal/biab-bali.html');
  const title = 'What Is BIAB? Builder Gel Nails in Bali | Lollygagss';
  assert.ok(html.includes(`<title>${title}</title>`));
  assert.ok(html.includes(`<meta property="og:title" content="${title}">`));
  assert.ok(html.includes(`<meta name="twitter:title" content="${title}">`));
  assert.ok(html.includes('"headline": "What Is BIAB? Builder Gel Nails in Bali",'));
  assert.ok(!html.includes('from Rp 325k'));
  assert.ok(html.includes('<h1>What Is <em>BIAB?</em><br>Why BIAB Nails Are So Popular in Bali Right Now</h1>'));
  assert.ok(html.includes('Lina Zahirah Dimes'));
  assert.ok(html.includes('<link rel="canonical" href="https://lollygagss.id/journal/biab-bali">'));
});
