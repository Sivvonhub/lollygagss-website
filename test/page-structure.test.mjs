// Page structure guards: one <main> landmark and an X card on every sitemap
// page, and the real logo image (not the old drawn svg) in the header and
// footer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileToUrl, readSitemap } from '../scripts/site-pages.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
process.chdir(ROOT);

const htmlFiles = execFileSync('git', ['ls-files', '*.html'], { encoding: 'utf8' })
  .split('\n').filter(Boolean);
const sitemapUrls = new Set(readSitemap().entries.map((e) => e.loc));
const sitemapFiles = htmlFiles.filter((f) => sitemapUrls.has(fileToUrl(f)));

test('every sitemap URL has a page behind it', () => {
  assert.equal(sitemapFiles.length, sitemapUrls.size);
});

const meta = (html, attr, key) =>
  [...html.matchAll(new RegExp(`<meta ${attr}="${key}" content="([^"]*)">`, 'g'))].map((m) => m[1]);

for (const file of sitemapFiles) {
  test(`${file}: exactly one <main> and an X card that matches Open Graph`, () => {
    const html = readFileSync(file, 'utf8');
    assert.equal((html.match(/<main[\s>]/g) || []).length, 1, '<main> count');
    assert.equal((html.match(/<\/main>/g) || []).length, 1, '</main> count');
    assert.deepEqual(meta(html, 'name', 'twitter:card'), ['summary_large_image']);
    for (const k of ['title', 'description', 'image']) {
      const og = meta(html, 'property', `og:${k}`);
      assert.equal(og.length, 1, `og:${k}`);
      assert.deepEqual(meta(html, 'name', `twitter:${k}`), og, `twitter:${k} differs from og:${k}`);
    }
  });
}

const OLD_LOGO = '<svg viewBox="0 0 120 120"';
// The inside of the first element that opens with `open`, up to `close`.
const block = (html, open, close) => {
  const i = html.indexOf(open);
  return i < 0 ? null : html.slice(i, html.indexOf(close, i));
};

for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  const nav = block(html, '<a class="nav-logo"', '</a>');
  const foot = block(html, '<div class="footer-brand">', '<p>');
  const links = file === 'links.html' ? block(html, '<div class="logo">', '</div>') : null;
  if (!nav && !foot && !links) continue;
  test(`${file}: logo image in place of the old drawn logo`, () => {
    for (const [where, part] of [['.nav-logo', nav], ['.footer-brand', foot], ['links .logo', links]]) {
      if (part === null) continue;
      assert.ok(!part.includes(OLD_LOGO), `old svg logo in ${where}`);
      assert.match(part, /<picture>[\s\S]*src="\/images\/brand\/lollygagss-studio-logo-\d+\.png"/, `logo image in ${where}`);
      assert.match(part, /alt=""/, `alt="" in ${where}`);
    }
    if (foot) assert.match(foot, /class="footer-logo-badge"/, 'white footer badge');
  });
}

test('every logo image file a page references exists', () => {
  const refs = new Set();
  for (const file of htmlFiles) {
    for (const m of readFileSync(file, 'utf8').matchAll(/\/images\/brand\/[^"\s,]+/g)) refs.add(m[0]);
  }
  assert.ok(refs.size >= 6, 'logo images referenced');
  for (const ref of refs) assert.ok(existsSync(ref.slice(1)), `${ref} is missing`);
});
