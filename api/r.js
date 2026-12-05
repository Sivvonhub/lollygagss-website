// api/r.js: Vercel serverless function (ES Module)
// Job B5: saves the WhatsApp click reference for a Google ad visitor.
// POST only, text/plain JSON body, sent in the background by the inline
// "wa-opener v2" block. See _ref-shared.js for validation and storage.
// Separate from the arrival beacon (/api/a): it never touches "hitm:" keys.

import { Redis } from '@upstash/redis';
import { createRefHandler } from './_ref-shared.js';

const KV_URL = process.env.KV_REST_API_URL;
const KV_TOKEN = process.env.KV_REST_API_TOKEN;
const redis = (KV_URL && KV_TOKEN) ? new Redis({ url: KV_URL, token: KV_TOKEN }) : null;

export default createRefHandler(redis);
