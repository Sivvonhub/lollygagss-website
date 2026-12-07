
// api/a.js — Vercel serverless function (ES Module)
// Server-side arrival beacon endpoint. See _hit-handler.js for the
// implementation; this file just wires it up as the current beacon path.
// (Previously /api/hit — renamed because that path matches common tracker
// blocklist patterns. The /api/hit alias, api/hit.js, was removed in
// December 2026.)

export { default } from './_hit-handler.js';
