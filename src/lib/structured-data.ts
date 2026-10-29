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

export function articleStructuredData(post: PublishedPost, site: URL, description: string, renderedImage?: string): JsonLd {
  const { author, website } = siteGraph(site);
  const url = new URL(`/${post.data.slug}/`, site).href;
  const modified = Date.parse(post.data.updatedAt ?? '');
  const published = Date.parse(post.data.publishedAt);
  const image = renderedImage ? new URL(renderedImage, site) : undefined;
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
      ...(image && ['https:', 'http:'].includes(image.protocol) ? { image: [image.href] } : {}),
    }],
  };
}

export function serializeJsonLd(data: JsonLd): string {
  // Prevent content such as </script> in an article title from closing the data block.
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
