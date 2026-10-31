import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { postEntryId } from './lib/post-collection';
import { nonBreakingSpaces } from './lib/typography';

const typographicText = z.string().min(1).transform(nonBreakingSpaces);

const posts = defineCollection({
  loader: glob({
    base: './src/content/posts',
    pattern: '**/*.mdx',
    generateId: ({ entry }) => postEntryId(entry),
  }),
  schema: ({ image }) => z.object({
    title: typographicText,
    slug: z.string(),
    status: z.enum(['published', 'draft', 'hidden']),
    publishedAt: z.string().nullable(),
    updatedAt: z.string().optional(),
    categories: z.array(z.string()),
    tags: z.array(z.string()),
    coverImage: image().optional(),
    external: z.array(z.object({
      type: z.enum(['television', 'article']),
      publisher: z.string().min(1),
      url: z.url({ protocol: /^https$/ }),
      label: typographicText,
    })).default([]),
  }).superRefine((post, context) => {
    if (post.status !== 'published') return;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(post.slug)) {
      context.addIssue({ code: 'custom', path: ['slug'], message: 'Published articles require a valid slug.' });
    }
    if (!post.publishedAt || !Number.isFinite(Date.parse(post.publishedAt))) {
      context.addIssue({ code: 'custom', path: ['publishedAt'], message: 'Published articles require a publication date.' });
    }
  }),
});

const series = defineCollection({
  loader: glob({
    base: './src/content/series',
    pattern: '**/*.mdx',
    generateId: ({ data }) => String(data.slug),
  }),
  schema: z.object({
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    title: typographicText,
    description: typographicText,
    category: z.string().min(1),
    order: z.number().int().default(0),
    entries: z.array(z.object({
      year: z.number().int().optional(),
      title: typographicText,
      url: z.union([
        z.url({ protocol: /^https$/ }),
        z.string().regex(/^\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/),
      ]).optional(),
    })),
  }),
});

export const collections = { posts, series };
