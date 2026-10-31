interface PostEntry {
  id: string;
  data: { slug: string; status: string; publishedAt: string | null };
}

// File identity stays separate from the public URL, so duplicate slugs survive
// loading and can be reported instead of silently replacing another article.
export const postEntryId = (entry: string) => entry.replace(/\\/g, '/').replace(/\.mdx$/, '');

export function selectPublishedPosts<T extends PostEntry>(entries: T[]): (T & { data: { publishedAt: string } })[] {
  const posts = entries.filter((post): post is T & { data: { publishedAt: string } } =>
    post.data.status === 'published' && post.data.publishedAt !== null,
  ).sort((a, b) => Date.parse(b.data.publishedAt) - Date.parse(a.data.publishedAt));

  const slugs = new Map<string, string>();
  for (const post of posts) {
    const previous = slugs.get(post.data.slug);
    if (previous !== undefined) {
      throw new Error(`Duplicate article slug "${post.data.slug}" in "${previous}" and "${post.id}".`);
    }
    slugs.set(post.data.slug, post.id);
  }
  return posts;
}
