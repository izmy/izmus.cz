import { getCollection, type CollectionEntry } from 'astro:content';
import { selectPublishedPosts } from './post-collection';
export { excerpt } from './excerpt';

export type PublishedPost = CollectionEntry<'posts'> & { data: { publishedAt: string } };

export async function getPublishedPosts(): Promise<PublishedPost[]> {
  return selectPublishedPosts(await getCollection('posts'));
}

export const postUrl = (post: PublishedPost) => `/${post.data.slug}/`;

export const formatDate = (value: string) => new Intl.DateTimeFormat('cs-CZ', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Prague',
}).format(new Date(value));

export function mediaUrl(value: string): string {
  const url = new URL(value.startsWith('//') ? `https:${value}` : value);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid media URL');
  if (['izmus.cz', 'post.izmus.cz'].includes(url.hostname)) url.protocol = 'https:';
  return url.href;
}

export function articleLink(href: string, posts: PublishedPost[]): string {
  try {
    const url = new URL(href, 'https://izmus.cz');
    if (!['izmus.cz', 'www.izmus.cz', 'post.izmus.cz'].includes(url.hostname)) return href;
    const post = posts.find((item) => url.pathname.replace(/\/$/, '') === `/${item.data.slug}`);
    return post ? `${postUrl(post)}${url.hash}` : href;
  } catch { return href; }
}
