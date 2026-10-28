import type { PublishedPost } from './posts';

export type JsonLd = Record<string, unknown>;

function siteGraph(site: URL) {
  const url = new URL('/', site).href;
  const author = {
    '@type': 'Person',
    '@id': 'https://jaroslavhrach.cz/#person',
    name: 'Jaroslav Hrách',
    url: 'https://jaroslavhrach.cz/',
  };
  const website = {
    '@type': 'WebSite',
    '@id': `${url}#website`,
    name: 'izmus.cz',
    url,
    inLanguage: 'cs',
    publisher: { '@id': author['@id'] },
  };
  return { author, website };
}

export function websiteStructuredData(site: URL, description: string): JsonLd {
  const { author, website } = siteGraph(site);
  return { '@context': 'https://schema.org', '@graph': [{ ...website, description }, author] };
}

function firstArticleImage(body: string, site: URL): string | undefined {
  // The converted MDX stores image URLs as JSON string expressions.
  const match = body.match(/<Image\b[^>]*\bsrc=\{("(?:\\.|[^"\\])*")\}/);
  if (!match) return;
  try {
    const image = new URL(JSON.parse(match[1]), site);
    if (!['https:', 'http:'].includes(image.protocol)) return;
    if (image.hostname === 'izmus.cz') image.protocol = 'https:';
    return image.href;
  } catch { return; }
}

export function articleStructuredData(post: PublishedPost, site: URL, description: string, renderedImage?: string): JsonLd {
  const { author, website } = siteGraph(site);
  const url = new URL(`/${post.data.slug}/`, site).href;
  const modified = Date.parse(post.data.updatedAt ?? '');
  const published = Date.parse(post.data.publishedAt);
  const image = renderedImage ? new URL(renderedImage, site).href : firstArticleImage(post.body ?? '', site);
  return {
    '@context': 'https://schema.org',
    '@graph': [website, author, {
      '@type': 'BlogPosting',
      '@id': `${url}#article`,
      url,
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      headline: post.data.title,
      description,
      inLanguage: 'cs',
      datePublished: post.data.publishedAt,
      ...(Number.isFinite(modified) && modified >= published ? { dateModified: post.data.updatedAt } : {}),
      author: { '@id': author['@id'] },
      publisher: { '@id': author['@id'] },
      isPartOf: { '@id': website['@id'] },
      ...(post.data.categories.length ? { articleSection: post.data.categories } : {}),
      ...(post.data.tags.length ? { keywords: post.data.tags } : {}),
      ...(image ? { image: [image] } : {}),
    }],
  };
}

export function serializeJsonLd(data: JsonLd): string {
  // Prevent content such as </script> in an article title from closing the data block.
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
