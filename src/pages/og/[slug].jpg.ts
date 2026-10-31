import type { APIRoute, GetStaticPaths } from 'astro';
import { getPublishedPosts } from '../../lib/posts';
import { articleSocialImagePath, renderArticleSocialImage } from '../../lib/social-image';

export const getStaticPaths = (async () => (await getPublishedPosts()).map(({ data }) => ({
  params: { slug: articleSocialImagePath(data).slice('/og/'.length, -'.jpg'.length) },
  props: { post: { slug: data.slug, title: data.title } },
}))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const image = await renderArticleSocialImage(props.post);
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/jpeg' } });
};
