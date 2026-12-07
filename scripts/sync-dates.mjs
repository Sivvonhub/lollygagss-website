#!/usr/bin/env node
// Keeps freshness dates honest. Run before committing any page change:
//
//   node scripts/sync-dates.mjs                 compare against origin/main
//   node scripts/sync-dates.mjs --base main     compare against another ref
//   node scripts/sync-dates.mjs --date 2026-12-07
//
// For every sitemap page whose VISIBLE text differs from the base ref, it sets
//   - the page's <lastmod> in sitemap.xml to the date (default: today in WITA)
//   - on journal articles, the Article "dateModified" and the visible
//     "Updated <span>Month YYYY</span>" line
// Tracking, script or markup-only changes do not count as content changes and
// leave the dates alone.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileToUrl, readSitemap, visibleText, todayWita } from './site-pages.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : def;
};
const base = opt('--base', 'origin/main');
const date = opt('--date', todayWita());
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Bad --date ${date}`);

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
const monthLabel = `${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;

const files = execFileSync('git', ['ls-files', '*.html'], { encoding: 'utf8' })
  .split('\n').filter(Boolean);
const { entries } = readSitemap();
const inSitemap = new Set(entries.map((e) => e.loc));

function baseVersion(file) {
  try {
    return execFileSync('git', ['show', `${base}:${file}`], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null; // new file
  }
}

const changed = [];
for (const file of files) {
  const url = fileToUrl(file);
  if (!inSitemap.has(url) || !existsSync(file)) continue;
  const before = baseVersion(file);
  const now = readFileSync(file, 'utf8');
  if (before !== null && visibleText(before) === visibleText(now)) continue;
  changed.push({ file, url });
}

let sitemap = readFileSync('sitemap.xml', 'utf8');
for (const { file, url } of changed) {
  const esc = url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  sitemap = sitemap.replace(
    new RegExp(`(<loc>${esc}</loc>\\s*<lastmod>)[^<]*(</lastmod>)`),
    `$1${date}$2`,
  );
  let html = readFileSync(file, 'utf8');
  if (/"@type"\s*:\s*"Article"/.test(html)) {
    html = html.replace(/("dateModified"\s*:\s*")[^"]*(")/, `$1${date}$2`);
    html = html.replace(/(Updated <span>)[^<]*(<\/span>)/, `$1${monthLabel}$2`);
    writeFileSync(file, html);
  }
  console.log(`updated ${date}  ${url}`);
}
writeFileSync('sitemap.xml', sitemap);
if (!changed.length) console.log(`No visible content changes against ${base}; dates left as they are.`);
