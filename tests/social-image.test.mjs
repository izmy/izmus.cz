import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { articleSocialImagePath, layoutSocialTitle, renderArticleSocialImage } from '../src/lib/social-image.ts';

const post = { slug: 'test', title: 'Život, hudba a pochybnosti', categories: ['Hudba'], publishedAt: '2026-10-31T12:00:00+01:00' };

test('social image URLs are stable and change with visible metadata', () => {
  const original = articleSocialImagePath(post);
  assert.match(original, /^\/og\/test-[a-f0-9]{12}\.jpg$/);
  assert.equal(articleSocialImagePath({ ...post }), original);
  assert.notEqual(articleSocialImagePath({ ...post, title: 'Jiný název' }), original);
  assert.equal(articleSocialImagePath({ ...post, categories: ['Sport'], publishedAt: '2026-11-01T12:00:00+01:00' }), original);
});

test('long Czech titles wrap and fit the reserved height without truncation', async () => {
  const title = 'Kanye West v Madridu – Na vrcholu světa, ale v pasti vlastního monumentu';
  const layout = await layoutSocialTitle(title);
  assert(layout.lines.length > 1);
  assert.equal(layout.lines.join(' '), title);
  assert(layout.lines.length * layout.lineHeight <= 164);
  assert(layout.size >= 16 && layout.size <= 48);
  const longWord = await layoutSocialTitle('A'.repeat(180));
  assert.equal(longWord.lines.join(''), 'A'.repeat(180));
  assert(longWord.lines.length * longWord.lineHeight <= 164);
});

test('rendering handles Czech accents and XML punctuation in a valid JPEG', async () => {
  const image = await renderArticleSocialImage({ ...post, title: 'Žluťoučký kůň & „hudba“ <test>' });
  const metadata = await sharp(image).metadata();
  assert.equal(metadata.format, 'jpeg');
  assert.equal(metadata.width, 1200);
  assert.equal(metadata.height, 630);
});
