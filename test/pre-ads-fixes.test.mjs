// v2.82: small fixes before the January ads (Dec 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('manicure and pedicure pages: message first so both are free, no promise to hold technicians', () => {
  for (const f of ['manicure-kerobokan.html', 'pedicure-kerobokan.html']) {
    assert.match(read(f), /There is no extra fee\. Message us on WhatsApp first so both are free\.<\/p>/, f);
    assert.doesNotMatch(read(f), /hold both/, f);
    assert.match(read(`id/${f}`), /Tidak ada biaya tambahan\. Chat kami dulu lewat WhatsApp supaya keduanya tersedia\.<\/p>/, `id/${f}`);
    assert.doesNotMatch(read(`id/${f}`), /bisa disiapkan untuk Anda/, `id/${f}`);
  }
});

test('BIAB pages: the hero intro says where the studio is and how far Seminyak is', () => {
  const intro = (f) => /<h1[\s\S]*?<p class="section-intro">([^<]+)<\/p>/.exec(read(f))[1];
  assert.match(intro('biab-manicure-kerobokan.html'), /^BIAB nails are a builder gel overlay .* We are in Kerobokan Kelod, ten to fifteen minutes from Seminyak\.$/);
  assert.match(intro('id/biab-manicure-kerobokan.html'), /^BIAB nails adalah lapisan builder gel .* sepuluh sampai lima belas menit dari Seminyak\.$/);
});

test('lash page: search description writes rupiah in full', () => {
  const d = /<meta name="description" content="([^"]+)"/.exec(read('lash-extensions-kerobokan.html'))[1];
  assert.match(d, /Classic Rp 250\.000, Volume Rp 350\.000\./);
  assert.doesNotMatch(d, /\d+k\b/);
  assert.ok(d.length <= 160, `${d.length} characters`);
});
