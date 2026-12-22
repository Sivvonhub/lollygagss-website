// api/ref-report.js: Vercel serverless function (ES Module)
// Job B5: protected lookup of WhatsApp click references.
//   GET /api/ref-report?days=N          records saved in the last N WITA days
//                                        (default 7, max 100), tests excluded
//   GET /api/ref-report?days=N&tests=1  the same with bcn=test records
//   GET /api/ref-report?ref=K7Q2        every record for one reference
//                                        (input is upper-cased)
// Each record shows campaignId, adGroupId and keyword when the ad's address
// carried lgc, lgg and lgk, and null for any that is absent.
// Auth: Authorization: Bearer <HIT_REPORT_SECRET>, the same secret and the
// same 404-on-bad-auth rule as /api/hit-report. Never accepted in the address.

import { Redis } from '@upstash/redis';
import { createRefReportHandler } from './_ref-shared.js';

const KV_URL = process.env.KV_REST_API_URL;
const KV_TOKEN = process.env.KV_REST_API_TOKEN;
const redis = (KV_URL && KV_TOKEN) ? new Redis({ url: KV_URL, token: KV_TOKEN }) : null;

export default createRefReportHandler(redis, process.env.HIT_REPORT_SECRET || '');
