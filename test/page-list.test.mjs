// Tests that the page list shared by the arrival beacon and the WhatsApp code
// saver (ALLOWED_PATHS in api/_hit-shared.js) matches the pages in the repo.
// A page missing from it has its visits filed under /other.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { ALLOWED_PATHS, OTHER_PATH_BUCKET, bucketPath } from '../api/_hit-shared.js';
import { fileToUrl, readSitemap } from '../scripts/site-pages.mjs';

const ROOT = new URL('..', import.meta.url).pathname;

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

const pathOf = (url) => new URL(url).pathname;
const PAGES = htmlFiles().filter((f) => f !== '404.html').map((f) => pathOf(fileToUrl(f)));
const SITEMAP = readSitemap(join(ROOT, 'sitemap.xml')).entries.map((e) => pathOf(e.loc));
const REWRITES = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8')).rewrites.map((r) => r.source);

function assertAllListed(paths, source) {
  assert.ok(paths.length > 0, `no paths read from ${source}`);
  const missing = paths.filter((p) => !ALLOWED_PATHS.has(p));
  assert.deepEqual(missing, [], `${missing.join(', ')} (${source}) is missing from the page list: add it to HTML_PAGE_PATHS in api/_hit-shared.js`);
}

describe('page list (api/_hit-shared.js)', () => {
  test('every HTML page is on the list', () => assertAllListed(PAGES, 'HTML file'));

  test('every sitemap page is on the list', () => assertAllListed(SITEMAP, 'sitemap.xml'));

  test('every vercel.json rewrite source is on the list', () => {
    const missing = REWRITES.filter((p) => !ALLOWED_PATHS.has(p));
    assert.deepEqual(missing, [], `${missing.join(', ')} (vercel.json rewrite) is missing from the page list: add it to VERCEL_REWRITE_SOURCE_PATHS in api/_hit-shared.js (a real page goes in HTML_PAGE_PATHS)`);
  });

  test('nothing on the list is stale', () => {
    const known = new Set([...PAGES, ...SITEMAP, ...REWRITES]);
    const stale = [...ALLOWED_PATHS].filter((p) => !known.has(p));
    assert.deepEqual(stale, [], `${stale.join(', ')} is on the page list but no longer exists: take it off HTML_PAGE_PATHS or VERCEL_REWRITE_SOURCE_PATHS in api/_hit-shared.js`);
  });

  test('home service pages are counted under their own path, unknown paths under /other', () => {
    assert.equal(bucketPath('/home-service-bali'), '/home-service-bali');
    assert.equal(bucketPath('/id/home-service-bali/'), '/id/home-service-bali');
    assert.equal(bucketPath('/no-such-page'), OTHER_PATH_BUCKET);
    assert.equal(OTHER_PATH_BUCKET, '/other');
  });
});
