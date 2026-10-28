import test from 'node:test';
import assert from 'node:assert/strict';
import { articleStructuredData, serializeJsonLd } from '../src/lib/structured-data.ts';
import { parse } from 'parse5';

const site = new URL('https://izmus.cz/');
const article = (changes = {}, body = '') => ({
  body,
  data: { slug: 'test', title: 'Test', publishedAt: '2020-01-01T12:00:00Z', updatedAt: '2020-01-02T12:00:00Z', categories: [], tags: [], ...changes },
});
const posting = (post) => articleStructuredData(post, site, 'Popis')['@graph'].find((node) => node['@type'] === 'BlogPosting');

test('JSON-LD serialization cannot close its script element', () => {
  const title = '</script><script>alert("x")</script> & <test>';
  const data = articleStructuredData(article({ title }), site, 'Popis');
  const serialized = serializeJsonLd(data);
  assert(!serialized.includes('<'));
  const document = parse(`<script type="application/ld+json">${serialized}</script>`);
  const head = document.childNodes.find((node) => node.tagName === 'html').childNodes.find((node) => node.tagName === 'head');
  assert.equal(head.childNodes.length, 1);
  const parsed = JSON.parse(head.childNodes[0].childNodes[0].value);
  assert.equal(parsed['@graph'].find((node) => node['@type'] === 'BlogPosting').headline, title);
});

test('article metadata omits invalid dates, missing images and empty categories', () => {
  for (const updatedAt of [undefined, '', 'invalid', '2019-01-01T00:00:00Z']) {
    const post = posting(article({ updatedAt }));
    assert.equal(post.dateModified, undefined);
    assert.equal(post.image, undefined);
    assert.equal(post.articleSection, undefined);
    assert.equal(post.keywords, undefined);
  }
  const post = posting(article({}, '<Image src={"http://izmus.cz/wp-content/uploads/photo.jpg"} />'));
  assert.deepEqual(post.image, ['https://izmus.cz/wp-content/uploads/photo.jpg']);
  assert.equal(post.dateModified, '2020-01-02T12:00:00Z');
  assert.equal(posting(article({}, '<Image src={"javascript:alert(1)"} />')).image, undefined);
});
