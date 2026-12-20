// Shared helpers for the date sync and IndexNow scripts.
// Maps HTML files to their live URLs and reads the sitemap.
import { readFileSync } from 'node:fs';

export const HOST = 'lollygagss.id';
export const ORIGIN = `https://${HOST}`;

// IndexNow key. The file <key>.txt at the site root must hold exactly this value.
export const INDEXNOW_KEY = '090a67cacf5d9c8c6e38483071e11078';

// index.html -> https://lollygagss.id/, id/index.html -> https://lollygagss.id/id,
// journal/biab-bali.html -> https://lollygagss.id/journal/biab-bali
export function fileToUrl(file) {
  const path = file.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\.html$/, '');
  if (path === 'index') return `${ORIGIN}/`;
  if (path.endsWith('/index')) return `${ORIGIN}/${path.slice(0, -'/index'.length)}`;
  return `${ORIGIN}/${path}`;
}

export function readSitemap(path = 'sitemap.xml') {
  const xml = readFileSync(path, 'utf8');
  const entries = [];
  for (const m of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = /<loc>(.*?)<\/loc>/.exec(m[1])?.[1];
    const lastmod = /<lastmod>(.*?)<\/lastmod>/.exec(m[1])?.[1] ?? null;
    if (loc) entries.push({ loc, lastmod });
  }
  return { xml, entries };
}

// Visible text only: drop scripts, styles, comments, inline <svg> drawings
// (their <text> is part of a picture, such as the old drawn logo, not reading
// text) and tags, collapse spaces.
// Used to tell a real content change from a tracking or markup-only change.
export function visibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<svg[\s>][\s\S]*?<\/svg>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Today's date in Bali (WITA, UTC+8) as YYYY-MM-DD.
export function todayWita() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}
