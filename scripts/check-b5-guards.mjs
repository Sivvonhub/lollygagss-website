#!/usr/bin/env node
// scripts/check-b5-guards.mjs: guard checks for job B5 (WhatsApp click reference).
// Not served: scripts/ is listed in .vercelignore.
//
// For every HTML page it records counts of the things job B5 must not change
// (wa.me links, Fresha links, GA4 and Google Ads IDs, book_click, title, meta
// description, canonical, JSON-LD) and a SHA-256 of the file with the
// wa-opener block (the "<!-- wa-opener vN" comment up to its closing
// </script>) cut out. If the job only touched the wa-opener block, every
// count and every hash stays the same.
//
// Usage:
//   node scripts/check-b5-guards.mjs                      print JSON for the working tree
//   node scripts/check-b5-guards.mjs --out base.json      also write it to a file
//   node scripts/check-b5-guards.mjs --compare base.json  compare with a saved run; exit 1 on any difference
//   node scripts/check-b5-guards.mjs --url https://lollygagss.id [--compare base.json]
//                                                         check the served HTML instead of local files

import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };

function listHtml(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listHtml(p));
    else if (name.endsWith('.html')) out.push(relative(ROOT, p));
  }
  return out.sort();
}

// Same cleanUrls mapping as api/_hit-shared.js.
function urlPath(file) {
  if (file === 'index.html') return '/';
  if (file.endsWith('/index.html')) return '/' + file.slice(0, -'/index.html'.length);
  return '/' + file.slice(0, -'.html'.length);
}

const sha = (s) => createHash('sha256').update(s).digest('hex');
const count = (s, re) => (s.match(re) || []).length;

export function stripOpener(html) {
  const start = html.search(/<!-- wa-opener v\d+/);
  if (start < 0) return { rest: html, version: null, found: false };
  const end = html.indexOf('</script>', start);
  if (end < 0) throw new Error('wa-opener comment without a closing </script>');
  const version = html.slice(start).match(/<!-- wa-opener (v\d+)/)[1];
  return { rest: html.slice(0, start) + html.slice(end + '</script>'.length), version, found: true };
}

export function measure(html) {
  const { rest, version } = stripOpener(html);
  const one = (re) => { const m = rest.match(re); return m ? sha(m[0]).slice(0, 16) : null; };
  return {
    waOpener: version,
    waHrefs: count(rest, /href=\s*"https:\/\/wa\.me\//g),
    freshaLinks: count(rest, /fresha\.com/g),
    ga4Ids: count(rest, /G-[A-Z0-9]{6,}/g),
    adsIds: count(rest, /AW-\d+/g),
    gtmLoader: count(rest, /googletagmanager\.com/g),
    gtagCalls: count(rest, /gtag\(/g),
    bookClick: count(rest, /book_click/g),
    titleHash: one(/<title>[\s\S]*?<\/title>/),
    metaDescHash: one(/<meta\s+name="description"[^>]*>/),
    canonicalHash: one(/<link\s+rel="canonical"[^>]*>/),
    jsonLdBlocks: count(rest, /<script\s+type="application\/ld\+json"/g),
    restSha256: sha(rest),
  };
}

async function main() {
  const base = opt('--url');
  const files = listHtml(ROOT);
  const result = {};
  for (const f of files) {
    let html;
    if (base) {
      if (f === '404.html') continue; // served only as an error page
      const res = await fetch(base.replace(/\/$/, '') + urlPath(f) + '?guard=' + Date.now(), { headers: { 'user-agent': 'b5-guard-check bot' } });
      if (!res.ok) { result[f] = { error: 'HTTP ' + res.status }; continue; }
      html = await res.text();
    } else {
      html = readFileSync(join(ROOT, f), 'utf8');
    }
    result[f] = measure(html);
  }
  const out = opt('--out');
  if (out) writeFileSync(out, JSON.stringify(result, null, 2) + '\n');

  const cmp = opt('--compare');
  if (!cmp) { console.log(JSON.stringify(result, null, 2)); return; }

  const before = JSON.parse(readFileSync(cmp, 'utf8'));
  let diffs = 0;
  for (const f of new Set([...Object.keys(before), ...Object.keys(result)])) {
    if (base && f === '404.html') continue;
    const a = before[f], b = result[f];
    if (!a || !b) { console.log(`DIFF ${f}: present ${!!a} -> ${!!b}`); diffs++; continue; }
    for (const k of Object.keys(a)) {
      if (k === 'waOpener') continue; // the version label is expected to change
      if (a[k] !== b[k]) { console.log(`DIFF ${f} ${k}: ${a[k]} -> ${b[k]}`); diffs++; }
    }
  }
  const versions = {};
  for (const f of Object.keys(result)) versions[result[f].waOpener] = (versions[result[f].waOpener] || 0) + 1;
  console.log('wa-opener versions:', JSON.stringify(versions));
  console.log(diffs ? `FAIL: ${diffs} difference(s)` : `PASS: ${Object.keys(result).length} files, all counts and hashes identical outside the wa-opener block`);
  process.exitCode = diffs ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) main();
