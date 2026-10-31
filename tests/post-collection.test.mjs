import test from 'node:test';
import assert from 'node:assert/strict';
import { postEntryId, selectPublishedPosts } from '../src/lib/post-collection.ts';

const post = (entry, slug, publishedAt, status = 'published') => ({
  id: postEntryId(entry), data: { slug, publishedAt, status },
});

test('distinct files retain their identities and duplicate public slugs report both sources', () => {
  const entries = [
    post('first/index.mdx', 'same-slug', '2026-10-31T12:00:00Z'),
    post('second/index.mdx', 'same-slug', '2026-10-30T12:00:00Z'),
  ];
  const store = new Map(entries.map((entry) => [entry.id, entry]));
  assert.equal(store.size, 2);
  assert.equal(postEntryId('folder\\index.mdx'), 'folder/index');
  assert.throws(() => selectPublishedPosts([...store.values()]), (error) => {
    assert.match(error.message, /Duplicate article slug "same-slug"/);
    assert.match(error.message, /first\/index/);
    assert.match(error.message, /second\/index/);
    return true;
  });
});

test('chronological order uses actual instants across offsets and date boundaries', () => {
  const entries = [
    post('earlier.mdx', 'earlier', '2026-10-31T10:00:00+02:00'),
    post('latest.mdx', 'latest', '2026-10-31T09:00:00Z'),
    post('previous-date.mdx', 'previous-date', '2026-10-30T23:30:00-08:00'),
  ];
  assert.deepEqual(selectPublishedPosts(entries).map((entry) => entry.data.slug), ['latest', 'earlier', 'previous-date']);
  assert.equal(entries[0].data.slug, 'earlier', 'Selecting posts must not reorder the source array');
});

test('unpublished articles do not claim public slugs and an empty collection stays empty', () => {
  const published = post('public.mdx', 'same-slug', '2026-10-31T12:00:00Z');
  assert.deepEqual(selectPublishedPosts([
    post('draft.mdx', 'same-slug', null, 'draft'),
    post('hidden.mdx', 'same-slug', '2026-10-31T13:00:00Z', 'hidden'),
    published,
  ]), [published]);
  assert.deepEqual(selectPublishedPosts([]), []);
});
