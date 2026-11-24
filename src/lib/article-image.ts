import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';

// .article-detail: 76ch in 20px Arial, minus 40px of .article-body padding.
const maxArticleImageWidth = 806;

export function getArticleImage(src: ImageMetadata) {
  return getImage({ src, width: Math.min(src.width, maxArticleImageWidth), format: 'webp' });
}
