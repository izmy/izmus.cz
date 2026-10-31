import test from 'node:test';
import assert from 'node:assert/strict';
import { markdownToHtml } from 'satteri';
import { nonBreakingSpaces, czechTypography } from '../src/lib/typography.ts';

test('Czech typography preserves wording, percentage meanings and existing nonbreaking spaces', () => {
  const source = 'V Praze a v Brně: 10 km, 100 Kč, 10 % a 10% sleva, 24. října, 24. 10. 2026, 1 500 Kč.';
  const result = nonBreakingSpaces(source);
  assert.equal(result.replaceAll('\u00a0', ' '), source);
  for (const phrase of ['V\u00a0Praze', 'a\u00a0v\u00a0Brně', '10\u00a0km', '100\u00a0Kč', '10\u00a0%', '10% sleva', '24.\u00a0října', '24.\u00a010.\u00a02026', '1\u00a0500\u00a0Kč']) {
    assert(result.includes(phrase), phrase);
  }
  assert.equal(nonBreakingSpaces(result), result);
  assert.equal(nonBreakingSpaces('v\nPraze 10\nkm'), 'v\u00a0Praze 10\u00a0km');
  assert.equal(nonBreakingSpaces('https://example.com/a test'), 'https://example.com/a test');
});

test('rendering binds text across inline formatting while preserving code, URLs and block boundaries', async () => {
  const source = 'V **Praze** jsem běžel 10 *km* a [v Brně](https://example.com/a?q=1).\n\n`v Praze 10 km`\n\n```text\nv Praze 10 km\n```\n\nKonec v\n\nPraze.';
  const result = await markdownToHtml(source, { features: { smartPunctuation: false }, hastPlugins: [czechTypography] });
  const html = result.html.replaceAll('&#160;', '\u00a0').replaceAll('&nbsp;', '\u00a0');
  assert(html.includes('V\u00a0<strong>Praze</strong>'));
  assert(html.includes('10\u00a0<em>km</em>'));
  assert(html.includes('href="https://example.com/a?q=1">v\u00a0Brně</a>'));
  assert(html.includes('<code>v Praze 10 km</code>'));
  assert(html.includes('<code class="language-text">v Praze 10 km\n</code>'));
  assert(html.includes('<p>Konec v</p>'));
  assert(html.includes('<p>Praze.</p>'));
});
