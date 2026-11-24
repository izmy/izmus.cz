import type { APIRoute, GetStaticPaths } from 'astro';
import { getRouteData, routeId } from '../../lib/route-data';

// Discover local GPX files automatically; no per-article registry is needed.
const files = import.meta.glob<string>('/src/content/**/*.gpx', { query: '?raw', import: 'default', eager: true });
const sources = new Map(Object.values(files).map((gpx) => [routeId(gpx), gpx]));
export const getStaticPaths: GetStaticPaths = () => [...sources.keys()].map((activity) => ({ params: { activity } }));
export const GET: APIRoute = ({ params }) => {
  const gpx = sources.get(params.activity ?? '');
  if (!gpx) return new Response(null, { status: 404 });
  return new Response(JSON.stringify(getRouteData(gpx).payload), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
