# Lollygagss website: repo rules

## Freshness dates (added v2.57)

Before committing any change to a page, run:

    node scripts/sync-dates.mjs

It compares each sitemap page's visible text with origin/main. For pages whose visible content changed, it sets the sitemap `<lastmod>` to today (WITA), and on journal articles also the Article `dateModified` and the visible "Updated <span>Month YYYY</span>" line. Tracking, script and markup-only changes leave the dates alone. Never hand-set every sitemap date to the same day.

`npm test` checks that every journal article has a `dateModified` that matches its sitemap lastmod and its visible Updated line.

## Page list

A new, renamed or removed page must be added to or taken off `HTML_PAGE_PATHS` in `api/_hit-shared.js` in the same PR. The arrival beacon and the WhatsApp code saver share that list, and a page missing from it is counted as `/other`. `npm test` checks it (`test/page-list.test.mjs`).

## IndexNow

`.github/workflows/indexnow.yml` submits the pages changed in each successful Vercel production deploy to IndexNow (Bing and others). The key file at the site root, `090a67cacf5d9c8c6e38483071e11078.txt`, must stay in place and keep its contents. To resubmit every sitemap page, run the workflow by hand from the Actions tab.

## llms.txt

`/llms.txt` summarises the studio for AI assistants. When prices, hours, address or pages change, update it in the same PR. Its links must be sitemap URLs (`npm test` checks this).
