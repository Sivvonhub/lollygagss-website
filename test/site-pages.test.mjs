// scripts/site-pages.mjs helpers used by the date sync.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { visibleText } from '../scripts/site-pages.mjs';

test('visibleText keeps reading text and drops scripts, styles and comments', () => {
  const html = '<style>p{}</style><p>Gel <b>Manicure</b></p><!-- note --><script>var a = "x";</script>';
  assert.equal(visibleText(html), 'Gel Manicure');
});

test('visibleText ignores text drawn inside an <svg>', () => {
  const drawn = '<a class="nav-logo" href="/"><svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">'
    + '<text x="8" y="92">L</text><text x="50" y="117">S</text><text>Lollygagss</text><text>STUDIO</text></svg></a>'
    + '<h1>Nail studio</h1>';
  const image = '<a class="nav-logo" href="/"><picture><img src="/images/brand/lollygagss-studio-logo-64.png" alt=""></picture></a>'
    + '<h1>Nail studio</h1>';
  assert.equal(visibleText(drawn), 'Nail studio');
  assert.equal(visibleText(drawn), visibleText(image), 'swapping the drawn logo for an image is markup-only');
});

test('visibleText still sees a change in reading text next to an <svg>', () => {
  const before = '<svg viewBox="0 0 24 24"><path d="M0 0"/></svg><p>Rp 195.000</p>';
  const after = '<svg viewBox="0 0 24 24"><path d="M0 0"/></svg><p>Rp 200.000</p>';
  assert.notEqual(visibleText(before), visibleText(after));
});
