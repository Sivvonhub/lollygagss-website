# REVIEW-B5: WhatsApp click reference for Google ad visitors

- **PR:** Sivvonhub/lollygagss-website#72 (draft, not merged)
- **Branch:** `claude/gallant-cannon-861o02`, from main at 1732db8
- **Versions:** v2.53 for this job; v2.52 back-fills the 5 Dec batch (PRs 68 to 71)
- **Served:** not served. `.vercelignore` lists `REVIEW-*.md` and `scripts/`, and no page links to this file.

## 1. What a Google ad visitor now sends

The preview is Vercel deployment `lollygagss-website-agsbz3faw-sivvonhubs-projects.vercel.app`, built from commit e1a9204 (after the owner's second review). The stable branch preview is `lollygagss-website-git-claude-gallan-bee841-sivvonhubs-projects.vercel.app`.

Address used: `?gclid=TEST-REF-CHECK&bcn=test`. The first message reads:

| Page | First WhatsApp message |
|---|---|
| English, /nail-salon-kerobokan | `Hi Lollygagss Studio, I saw your ad and I'd like to book a nail appointment. My code is H5FHV.` |
| Indonesian, /id/salon-kuku-kerobokan | `Halo Lollygagss Studio, saya lihat iklannya dan mau booking perawatan kuku. Kode saya H5FHV.` |

On the same pages, the other buttons read:
- `Hi Lollygagss Studio, I saw your ad and I'd like to ask about a nail appointment. My code is H5FHV.`
- `Hi Lollygagss Studio, I saw your ad and I'd like to ask about home service. My code is H5FHV.`
- `Halo Lollygagss Studio, saya lihat iklannya dan mau tanya jadwal untuk perawatan kuku. Kode saya H5FHV.`
- `Halo Lollygagss Studio, saya lihat iklannya dan ingin bertanya tentang layanan ke rumah. Kode saya H5FHV.`

Everything before the code sentence is exactly the v1 text for an ad visitor.

With no click ID, the same pages read exactly as production does today. For example:
- `Hi Lollygagss Studio, I'd like to book a nail appointment.`
- `Halo Lollygagss Studio, saya mau booking perawatan kuku.`

The wa.me hrefs were compared with lollygagss.id and are identical.

**How this was tested.** This environment's network blocks `*.vercel.app`, so a browser could not open the preview directly.
1. The served HTML was fetched through the Vercel connector. It is byte-identical to the branch files.
2. It was then loaded in headless Chromium at the preview address. Playwright answered `/api/r` locally and blocked every other request, including Google.
3. Results: no page errors, one save request with `t:1`, and the links were rewritten before that request.

**Not tested on the preview:** the real save and the lookup. The Vercel connector could not list the project's environment variables (403), so it is unknown whether Preview has the database and secret. As agreed, the save is tested on production in Phase 2 with `?gclid=TEST-REF-CHECK&bcn=test`.

## 2. Checklist

| Item | Result | Evidence |
|---|---|---|
| B1 reference | PASS | A code of 5 characters worked out from the click ID by a 53-bit hash. Alphabet `23456789CDFHJKMNPQRTVWX` (23 symbols: no 0 O 1 I L, no vowels, no S Z B G). Kept in sessionStorage `lg_wa_ref` beside `lg_wa_src`. Page and server give the same reference for 20,000 random IDs (test), and the second reviewer fuzzed a further 200,000. |
| B2 server record | PASS | `/api/r` stores: ref, click ID exactly as received, type (gclid, then gbraid, then wbraid), all IDs, landing path (beacon allow-list), language, arrival time (visitor clock, dropped if implausible), saved time (UTC), attempt, test flag, bot flag. `wref:` keys expire after 100 days. No IP, user agent, country or referrer (test). Every field is validated and anything wrong is rejected, never cleaned; body limit 4 KB. |
| B3 wording | PASS | As changed in the owner's second review: ad visitors with a code get the exact v1 line followed by ` My code is XXXXX.` / ` Kode saya XXXXX.`, with a full stop added first if the request has no ending punctuation (`!` and `?` are kept; tested). For ad visitors, v2 minus the code sentence equals v1. For every other source, in both languages, v2 output equals v1 exactly (14 tests against v1 code kept in `test/fixtures/wa-opener-v1.txt`). |
| B4 fallback and retry | PASS | Storage blocked, no fetch, no Math.imul or URLSearchParams, or an empty or odd click ID: exact v1 text, nothing sent. Links are assigned before the fetch (test). Unsaved saves retry after 4 s on the same page, on every later page and on back/forward restore, up to 5 attempts; a 400 is not retried. `?ref=` returns `found:false` for a reference that was never saved. Rejected saves log their reference in the function logs. |
| B5 lookup | PASS | `/api/ref-report` uses `Authorization: Bearer HIT_REPORT_SECRET` with `timingSafeEqual` and returns 404 without it. `?days=N` (1-100, default 7) excludes tests unless `tests=1` and includes `cappedByDay` and `cappedTestByDay`. `?ref=` is upper-cased and returns every record for the reference. Reads are pipelined (a 90-day report takes a handful of round trips; tested with 451 records). |
| B6 version | PASS | All 19 pages say "wa-opener v2" (identical block, sha256 prefix `06a95f8e4fe3`); no v1 left. Changelog: v2.52 (5 Dec back-fill) and v2.53. |
| D1 book_click, no listener | PASS | Guard: book_click count unchanged (19). The block adds no click listener (only `pageshow`), checked by a test. Links stay plain `https://wa.me/…?text=`. |
| D2 tags | PASS | Guard: GA4 IDs 38, AW IDs 11, googletagmanager 19 and gtag calls 88, all unchanged. The block has no gtag or dataLayer. |
| D3 pages | PASS | Guard: every HTML file is byte-identical to main outside the wa-opener block (title, meta description, canonical, JSON-LD, Fresha links 210, wa.me hrefs 69). vercel.json, sitemap.xml and 404.html are unchanged. |
| D4 beacon | PASS | `git diff 1732db8 -- api/a.js api/hit.js api/_hit-handler.js api/_hit-shared.js api/hit-report.js test/hit-handler.test.mjs vercel.json package.json package-lock.json 404.html sitemap.xml` gives 0 lines. The new keys use the `wref:` prefix; hit-report reads only `hitm:`. The 13 beacon tests pass unchanged. |

## 3. Guard compare (`scripts/check-b5-guards.mjs`)

The baseline is main at 1732db8, recorded in Phase 0. Result at HEAD:

```
wa-opener versions: {"null":1,"v2":19}
PASS: 20 files, all counts and hashes identical outside the wa-opener block
```

Totals, unchanged from the baseline: waHrefs 69, freshaLinks 210, ga4Ids 38, adsIds 11, gtmLoader 19, gtagCalls 88, bookClick 19, jsonLdBlocks 44. Both reviewers rebuilt the baseline themselves from a separate 1732db8 checkout and got PASS.

## 4. Test results

`npm test` (node --test) at e1a9204: **79 tests, 79 pass, 0 fail**.

| File | Tests | What it covers |
|---|---|---|
| test/hit-handler.test.mjs | 13 | Unchanged; 13 of 13 pass |
| test/wa-opener.test.mjs | 44 | Runs the real inline block from the HTML files in node:vm against the v1 block |
| test/ref.test.mjs | 22 | `/api/r` and `/api/ref-report` with an in-memory Upstash fake (pipeline, HyperLogLog and automatic-deserialisation behaviour) |

The brief's required cases, each covered:
- **Ad arrival creates and saves a reference:** covered.
- **Code in English and Indonesian openers:** covered, including the full stop rule.
- **Survives a second page:** covered.
- **Non-ad arrival unchanged:** 14 source and language cases.
- **Failed save falls back and is retried:** same page, later page and bfcache; at most 5 attempts; 400 not retried.
- **bcn=test flagged:** covered. The separate test cap of 200 a day is covered too.
- **Lookup needs the secret:** missing, wrong, in the address and empty secret all give 404.
- **Never-saved reference is distinguishable:** covered.
- **Oversized or malformed input rejected:** 24 cases.
- **Existing beacon tests:** pass unchanged.

## 5. Independent reviews

Both reviewers were separate subagents that had not seen the work. Each got only the brief, the approved design and the diff.

### Round 1 (diff c803de3)

| # | Finding | Action |
|---|---|---|
| 1 | [MEDIUM] Lookup made one sequential Redis call per reference; a 90-day report could take minutes and time out | **Fixed:** day sets, hashes and capped counts are read in pipelines (200 references per request); tested |
| 2 | [LOW] Cap counter counted page retries, not clicks | **Fixed:** counted per click (now a HyperLogLog, see round 2) |
| 3 | [LOW] A corrupt `lg_wa_ref` disabled references for the rest of the visit | **Fixed:** load() recovers and the next ad arrival overwrites it; tested |
| 4 | [LOW] A save rejected as invalid could not be told apart | **Fixed:** the well-formed reference (never the click ID) is logged; the `found:false` note names all three causes |
| 5 | [LOW] 2 KB body limit below a real three-ID record | **Fixed:** 4 KB; tested with three 512-character IDs |
| 6 | [LOW] Duplicate sends (timer, pageshow, a returning click) used up attempts | **Fixed:** a save in flight is not resent from the same page, and a returning click is not queued twice. Sends from two pages can still overlap; the server answers the second with `dup:1`. |
| 7 | [LOW] Importing `isBotUA` from the beacon module builds an extra unused Redis client | **Not fixed:** moving or copying it means touching beacon files (D4), and it is harmless (no network until used) |
| 8 | [LOW] Arrival time not range-checked | **Fixed:** more than 1 day ahead or more than 100 days back keeps the record with `a: null` |
| 9 | [LOW] REVIEW-B5.md missing | **Fixed:** this file |
| 10 | [LOW] The public endpoint lets anyone fill the daily cap | **Not fixed:** you declined a firewall rule for this job; `cappedByDay` shows when it happens |
| 11 | [LOW] Test gaps: rewrite before fetch, old browsers, queue limit, Buffer and object bodies, wider hash parity | **Fixed:** all added |

The round-1 reviewer gave PASS on B1 to B6 and D1 to D4, with the medium finding against B5.

### Round 2 (whole PR, focused on fix commit 6f7afd9)

The reviewer confirmed all seven fixes work, then found:

| # | Finding | Action |
|---|---|---|
| 1 | [MEDIUM] The cap fix stored every refused click in a set with no limit; a flood could grow the shared Upstash database (the beacon's too) | **Fixed:** `PFADD`/`PFCOUNT` (HyperLogLog), which counts each click once and never exceeds about 12 KB |
| 2 | [MEDIUM] Test records (`t:1`) skip the cap, so anyone posting `t:1` records could grow storage (up to ~3 KB each, kept 100 days) | **Fixed after the owner's decision:** separate cap of 200 new test records per WITA day (see section 5a) |
| 3 | [LOW] The queue could drop an unsaved click it had room for when a visitor returned to a queued click | **Fixed:** filter before push; tested |
| 4 | [LOW] REVIEW-B5.md missing | **Fixed:** this file |

The round-2 reviewer gave PASS on B1 to B6 and D1 to D4.

### 5a. Owner's second review (approved with two changes)

| # | Owner's decision | Action |
|---|---|---|
| 1 | Separate daily cap of 200 new test (`t:1`) records per WITA day, refused with 503, counted per click with a HyperLogLog under its own key, reported as `cappedTestByDay` | **Done:** `TEST_DAILY_CAP = 200`; key `wref:cappedtest:<date>` (PFADD/PFCOUNT); test added. Real records are unaffected by the test cap and the reverse. |
| 2 | 5-character codes such as H5FHV accepted | No change |
| 3 | Code in GA4 `link_url` accepted | No change |
| 4 | Phase 2 test with `?gclid=TEST-REF-CHECK&bcn=test` agreed | Planned for Phase 2 |
| 5 | Code moved out of brackets to the end: "… I saw your ad and <request>. My code is H5FHV." / "… saya lihat iklannya dan <request>. Kode saya H5FHV." | **Done:** see sections 1 and 2 (B3). Fallbacks unchanged: no code shown means the v1 text. |

After these changes:
- **Tests:** 79 of 79 pass.
- **Guard compare:** PASS.
- **Protected files:** the beacon files, hit-report, beacon tests, vercel.json, package.json and 404.html show a 0-line diff.
- **Preview:** the served pages at e1a9204 are byte-identical to the branch.
- **No-code text:** the wa.me hrefs on both test pages match lollygagss.id.

## 6. Chosen not to fix, and why

- **`isBotUA` imported from the beacon module:** keeps the beacon files untouched (D4).
- **The public endpoint can fill the daily cap:** you declined a firewall rule for this job. Refusals show in `cappedByDay`. The remedy is a Vercel Firewall rate-limit rule on `/api/r`.
- **Overlapping sends from two pages:** harmless, because the server deduplicates.
- **Vercel's own request logs record client IPs for their normal retention:** this is outside the app's control. The app stores and logs no IP.

## 7. Files

**New**
- api/r.js
- api/_ref-shared.js
- api/ref-report.js
- test/wa-opener.test.mjs
- test/ref.test.mjs
- test/fixtures/wa-opener-v1.txt
- scripts/check-b5-guards.mjs
- REVIEW-B5.md

**Changed**
- The 19 HTML files: the wa-opener block only.
- .vercelignore: adds `scripts/` and `REVIEW-*.md`.
- Lollygagss Website Changelog.txt: v2.52 and v2.53.

## 8. Remaining uncertainties for Phase 2

The owner answered questions 1 to 4 of the earlier list in the second review (section 5a). Still open:

- **Preview database:** whether Preview shares production Redis could not be checked. The first real save happens on production in Phase 2.
- **Upstash plan limits:** not visible from this session.
- **Real browser test:** Chromium was only run on the served HTML with the network intercepted, not against the live preview.

## 9. 22 Dec 2026: page list and ad fields (v2.72)

The sections above describe the first release and are left as written. This one records what v2.72 adds.

**Page list.** `/home-service-bali` and `/id/home-service-bali` are in `HTML_PAGE_PATHS` (`api/_hit-shared.js`), so a record from those pages keeps its landing path instead of `/other`. `test/page-list.test.mjs` fails when an HTML page, a sitemap page or a vercel.json rewrite is missing from the list, or when an entry is stale. Records and counts already saved under `/other` stay there.

**New optional field `ad`** in the `/api/r` body and the stored record, read from the landing address:

| Key | URL parameter | Meaning | Rule | Shown in `/api/ref-report` as |
|---|---|---|---|---|
| `c` | `lgc` | campaign ID | 1 to 20 digits | `campaignId` |
| `g` | `lgg` | ad group ID | 1 to 20 digits | `adGroupId` |
| `k` | `lgk` | the advertiser's keyword | 1 to 80 of a-z, 0-9, space and `. & ' + _ -`; no leading, trailing or double space | `keyword` |

- **Page:** the keyword is lower-cased and its spaces tidied, then checked. A missing or odd value is left out and the rest are kept. With none, there is no `ad` key and the body is the same as before. Retries and queued clicks send the same `ad`. The same click ID again keeps the stored record.
- **Server:** checks and never cleans. An `ad` that is not a plain object with one to three of these keys, or a value that breaks its rule, is refused with 400 `bad ad fields` and nothing is written. A body with no `ad` saves as before, so pages cached before this release keep working.
- **Report:** the three fields are null when absent.
- **Unchanged:** the reference, the opening lines, the 4,096 body limit and what is never stored (IP address, user agent, country, referrer, search query).
- **Left out by the rule:** a keyword with an accent, comma, slash, quote or bracket is not saved; the two IDs still are.

**Results**

- `npm test`: 235 pass, 0 fail (213 before): 5 new in page-list, 5 in ref, 12 in wa-opener.
- Page and server agree on one shared list of 20 tidy sample values, and the server accepts whatever the page sends from untidy input.
- Block identical in all 23 pages, sha256 prefix `948c3d2f05fc`.
- Guard compare against main at 8dea217: PASS, 24 files, all counts and hashes identical outside the wa-opener block.
- `scripts/sync-dates.mjs`: no dates changed.
- Headless Chromium on both home service pages, local files with the network intercepted: one save request, no page errors, WhatsApp links identical with and without the parameters.
