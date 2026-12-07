#!/usr/bin/env node
// Tells IndexNow (Bing, Yandex, Seznam, Naver and others) which pages changed.
// Bing's index feeds ChatGPT search and Copilot.
//
//   node scripts/indexnow-submit.mjs --all                  every sitemap URL
//   node scripts/indexnow-submit.mjs --changed BASE HEAD    pages changed between two commits
//   node scripts/indexnow-submit.mjs URL [URL ...]          specific URLs
//   add --dry-run to print without sending
//
// The key file <KEY>.txt sits at the site root so search engines can verify it.
import { execFileSync } from 'node:child_process';
import { HOST, ORIGIN, INDEXNOW_KEY, fileToUrl, readSitemap } from './site-pages.mjs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const { entries } = readSitemap();
const sitemapUrls = entries.map((e) => e.loc);

let urls = [];
if (args.includes('--all')) {
  urls = sitemapUrls;
} else if (args.includes('--changed')) {
  const i = args.indexOf('--changed');
  const [baseRef, headRef] = [args[i + 1], args[i + 2]];
  const files = execFileSync('git', ['diff', '--name-only', baseRef, headRef, '--', '*.html'], { encoding: 'utf8' })
    .split('\n').filter(Boolean);
  urls = files.map(fileToUrl).filter((u) => sitemapUrls.includes(u));
} else {
  urls = args.filter((a) => a.startsWith(ORIGIN));
}

urls = [...new Set(urls)];
if (!urls.length) {
  console.log('Nothing to submit.');
  process.exit(0);
}
console.log(`Submitting ${urls.length} URL(s):\n  ${urls.join('\n  ')}`);
if (dryRun) process.exit(0);

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({
    host: HOST,
    key: INDEXNOW_KEY,
    keyLocation: `${ORIGIN}/${INDEXNOW_KEY}.txt`,
    urlList: urls,
  }),
});
console.log(`IndexNow answered ${res.status} ${res.statusText}`);
// 200 = received, 202 = received and key check pending. Anything else is a failure.
if (res.status !== 200 && res.status !== 202) {
  console.log(await res.text());
  process.exit(1);
}
