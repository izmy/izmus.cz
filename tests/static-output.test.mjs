import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'parse5';
import YAML from 'yaml';
import sharp from 'sharp';

const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const readPage = async (name) => parse(await readFile(new URL(name, output), 'utf8'));
const findAll = (node, predicate) => [
  ...(predicate(node) ? [node] : []),
  ...(node.childNodes || []).flatMap((child) => findAll(child, predicate)),
];
const attr = (node, name) => node.attrs?.find((attribute) => attribute.name === name)?.value;
const hasClass = (node, name) => attr(node, 'class')?.split(/\s+/).includes(name);
const text = (node) => node.nodeName === '#text' ? node.value : (node.childNodes || []).map(text).join('');
async function readSources(collection) {
  const directory = new URL(`src/content/${collection}/`, root);
  const names = await readdir(directory, { recursive: true }).catch((error) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  return Promise.all(names.filter((name) => name.endsWith('.mdx')).map(async (name) => {
    const source = await readFile(new URL(name, directory), 'utf8');
    const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---([\s\S]*)$/);
    assert(match, `Missing frontmatter: ${name}`);
    return { name, source, data: YAML.parse(match[1]), body: match[2] };
  }));
}
const sources = await readSources('posts');
const published = sources.filter(({ data }) => data.status === 'published')
  .sort((a, b) => Date.parse(b.data.publishedAt) - Date.parse(a.data.publishedAt));
const series = (await readSources('series')).sort((a, b) =>
  (a.data.order ?? 0) - (b.data.order ?? 0) || a.data.title.localeCompare(b.data.title, 'cs'));
const listingNames = Array.from({ length: Math.max(1, Math.ceil(published.length / 10)) }, (_, index) => index === 0 ? 'index.html' : `strana/${index + 1}/index.html`);
const seriesNames = series.map(({ data }) => `serie/${data.slug}/index.html`);
const articleNames = published.map(({ data }) => `${data.slug}/index.html`);
const listings = await Promise.all(listingNames.map(readPage));
const imageCount = (source) => [...source.matchAll(/<(?:Image|BrowserScreenshot|TelevisionFrame)\b|!\[[^\]]*\]\(/g)].length
  + [...source.matchAll(/<Instagram\b[\s\S]*?\/>/g)].filter(([component]) => /\bimage=/.test(component)).length;

const outputForLink = (href) => {
  const pathname = new URL(href, 'https://izmus.cz').pathname;
  return pathname === '/' ? 'index.html' : `${pathname.slice(1).replace(/\/$/, '')}/index.html`;
};

test('published posts keep their images beside the MDX and render local assets', async () => {
  for (const post of published) {
    const directory = path.dirname(post.name);
    for (const match of post.source.matchAll(/^import articlePhoto\d+ from "(\.\/[^"\n]+)";/gm)) {
      await access(new URL(`src/content/posts/${directory}/${match[1].slice(2)}`, root));
    }
    const page = await readPage(`${post.data.slug}/index.html`);
    const body = findAll(page, (node) => hasClass(node, 'article-body'))[0];
    const images = findAll(body, (node) => node.tagName === 'img');
    assert.equal(images.length, imageCount(post.body));
    for (const image of images) {
      assert.match(attr(image, 'src'), /^\/_astro\//);
      await access(new URL(attr(image, 'src').slice(1), output));
    }
    const description = attr(findAll(page, (node) => node.tagName === 'meta' && attr(node, 'name') === 'description')[0], 'content');
    assert(!description.includes('import articlePhoto'));
  }
});

test('every published article has a card and a standalone HTML page', async () => {
  const cards = listings.flatMap((page) => findAll(page, (node) => hasClass(node, 'entry')));
  assert.equal(cards.length, published.length);
  assert.deepEqual(cards.map((card) => attr(card, 'id').replace(/^post-/, '')), published.map(({ data }) => data.slug));
  for (const post of published) {
    const page = await readPage(`${post.data.slug}/index.html`);
    assert.equal(findAll(page, (node) => node.tagName === 'h1').length, 1);
    assert.equal(findAll(page, (node) => hasClass(node, 'article-body')).length, 1);
    assert.equal(findAll(page, (node) => node.tagName === 'img').length, imageCount(post.body));
    assert.equal(findAll(page, (node) => node.tagName === 'iframe').length, (post.body.match(/<(?:YouTube|Vimeo)\b/g) || []).length);
    for (const link of findAll(page, (node) => node.tagName === 'a' && attr(node, 'href')?.startsWith('/'))) {
      await access(new URL(outputForLink(attr(link, 'href')), output));
    }
  }
});

test('pagination handles empty, single-page and multiple-page listings', async () => {
  for (const [index, page] of listings.entries()) {
    const count = Math.min(10, Math.max(0, published.length - index * 10));
    assert.equal(findAll(page, (node) => hasClass(node, 'entry')).length, count);
    assert.equal(findAll(page, (node) => hasClass(node, 'entry-featured')).length, index === 0 && count > 0 ? 1 : 0);
    assert.equal(findAll(page, (node) => node.tagName === 'h1').length, 1);
    const navigations = findAll(page, (node) => hasClass(node, 'pagination'));
    assert.equal(navigations.length, listings.length > 1 ? 1 : 0);
    if (navigations.length) {
      const current = findAll(navigations[0], (node) => attr(node, 'aria-current') === 'page');
      assert.equal(current.length, 1);
      assert.equal(text(current[0]), String(index + 1));
      assert.equal(findAll(navigations[0], (node) => attr(node, 'rel') === 'prev').length, index > 0 ? 1 : 0);
      assert.equal(findAll(navigations[0], (node) => attr(node, 'rel') === 'next').length, index < listings.length - 1 ? 1 : 0);
      for (const link of findAll(navigations[0], (node) => node.tagName === 'a')) await access(new URL(outputForLink(attr(link, 'href')), output));
    }
  }
  if (published.length === 0) assert(text(listings[0]).includes('Zatím tu nejsou žádné články.'));
  await assert.rejects(access(new URL('strana/1/index.html', output)));
  await assert.rejects(access(new URL(`strana/${listings.length + 1}/index.html`, output)));
});

test('series lists available entries and keeps local and external navigation distinct', async () => {
  const overview = await readPage('serie/index.html');
  const cards = findAll(overview, (node) => node.tagName === 'a' && hasClass(node, 'entry-link'));
  assert.deepEqual(cards.map((node) => attr(node, 'href')), series.map(({ data }) => `/serie/${data.slug}/`));
  if (series.length === 0) assert(text(overview).includes('Zatím tu nejsou žádné série.'));
  for (const item of series) {
    const page = await readPage(`serie/${item.data.slug}/index.html`);
    const expected = [...item.data.entries].sort((a, b) => (b.year ?? 0) - (a.year ?? 0)).filter((entry) => entry.url);
    const list = findAll(page, (node) => hasClass(node, 'series-articles'))[0];
    const links = list ? findAll(list, (node) => node.tagName === 'a') : [];
    assert.deepEqual(links.map((node) => attr(node, 'href')), expected.map((entry) => entry.url));
    for (const link of links) {
      const href = attr(link, 'href');
      assert.equal(attr(link, 'target'), href.startsWith('/') ? undefined : '_blank');
      if (href.startsWith('/')) {
        await access(new URL(outputForLink(href), output));
        const article = await readPage(outputForLink(href));
        assert(findAll(article, (node) => node.tagName === 'a' && hasClass(node, 'article-series-link') && attr(node, 'href') === `/serie/${item.data.slug}/`).length > 0);
      } else assert.equal(attr(link, 'rel'), 'noopener noreferrer');
    }
  }
});

test('archive lists published articles in local year groups and supports an empty collection', async () => {
  const page = await readPage('archiv/index.html');
  const entries = findAll(page, (node) => attr(node, 'data-archive-entry') !== undefined);
  assert.deepEqual(entries.map((entry) => attr(findAll(entry, (node) => node.tagName === 'a')[0], 'href')), published.map(({ data }) => `/${data.slug}/`));
  for (const entry of entries) {
    const parts = new Intl.DateTimeFormat('cs-CZ', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Europe/Prague' }).formatToParts(new Date(attr(entry, 'data-date')));
    const part = (name) => parts.find((item) => item.type === name).value;
    assert.equal(attr(entry, 'data-archive-month'), part('month'));
    assert.equal(text(findAll(entry, (node) => node.tagName === 'time')[0]), `${part('day')}. ${part('month')}.`);
    let group = entry.parentNode;
    while (attr(group, 'data-archive-year') === undefined) group = group.parentNode;
    assert.equal(attr(group, 'data-archive-year'), part('year'));
  }
  assert.equal(findAll(page, (node) => node.tagName === 'input' && attr(node, 'name') === 'q').length, published.length > 0 ? 1 : 0);
  if (!published.length) assert(text(page).includes('Archiv je zatím prázdný.'));
  assert.equal(findAll(page, (node) => attr(node, 'data-archive-init') !== undefined).length, 1);
});

test('homepage and articles expose valid JSON-LD matching their content', async () => {
  const jsonLd = (page) => {
    const scripts = findAll(page, (node) => node.tagName === 'script' && attr(node, 'type') === 'application/ld+json');
    assert.equal(scripts.length, 1);
    const data = JSON.parse(text(scripts[0]));
    assert.equal(data['@context'], 'https://schema.org');
    return data['@graph'];
  };
  const graph = jsonLd(listings[0]);
  const site = graph.find((node) => node['@type'] === 'WebSite');
  assert.equal(site.name, 'izmus.cz');
  assert.equal(site.url, 'https://izmus.cz/');
  assert.equal(graph.filter((node) => node['@type'] === 'BlogPosting').length, 0);
  for (const source of published) {
    const page = await readPage(`${source.data.slug}/index.html`);
    const graph = jsonLd(page);
    const post = graph.find((node) => node['@type'] === 'BlogPosting');
    const person = graph.find((node) => node['@type'] === 'Person');
    assert.equal(post.url, `https://izmus.cz/${source.data.slug}/`);
    assert.equal(post.headline, text(findAll(page, (node) => node.tagName === 'h1')[0]));
    assert.equal(post.datePublished, source.data.publishedAt);
    const modified = source.data.updatedAt;
    assert.equal(post.dateModified, Number.isFinite(Date.parse(modified)) && Date.parse(modified) >= Date.parse(post.datePublished) ? modified : undefined);
    assert.equal(post.author['@id'], person['@id']);
    const images = findAll(page, (node) => node.tagName === 'img').map((node) => new URL(attr(node, 'src'), 'https://izmus.cz').href);
    for (const image of post.image ?? []) assert(images.includes(image));
    if (!images.length) assert.equal(post.image, undefined);
  }
  for (const name of [...listingNames.slice(1), '404.html', 'serie/index.html', ...seriesNames]) {
    assert.equal(findAll(await readPage(name), (node) => node.tagName === 'script' && attr(node, 'type') === 'application/ld+json').length, 0);
  }
});

test('drafts and hidden articles are excluded and external links keep their destinations', async () => {
  const pages = await Promise.all([...listingNames, 'archiv/index.html', ...articleNames].map(readPage));
  for (const { data } of sources.filter(({ data }) => data.status !== 'published')) {
    for (const page of pages) {
      assert(!findAll(page, (node) => node.tagName === 'a' && attr(node, 'href') === `/${data.slug}/`).length);
    }
    await assert.rejects(access(new URL(`${data.slug}/index.html`, output)));
  }
  for (const post of published) {
    const external = post.data.external ?? [];
    const page = await readPage(`${post.data.slug}/index.html`);
    const badges = findAll(page, (node) => hasClass(node, 'post-context-external'));
    assert.equal(badges.length, external.length > 0 ? 1 : 0);
    if (badges.length) {
      assert.equal(badges[0].tagName, 'span');
      assert.equal(text(badges[0]).trim(), 'Externí');
    }
    const links = findAll(page, (node) => node.tagName === 'a' && hasClass(node, 'article-source-link'));
    assert.deepEqual(links.map((node) => attr(node, 'href')), external.map((link) => new URL(link.url).href));
    assert.deepEqual(links.map((node) => text(node).trim().replaceAll('\u00a0', ' ')), external.map((link) => link.label.replaceAll('\u00a0', ' ')));
    for (const link of links) {
      assert.equal(attr(link, 'target'), '_blank');
      assert.equal(attr(link, 'rel'), 'noopener noreferrer');
    }
  }
});

test('articles have individual social previews while general pages share the site image', async () => {
  const generalImages = new Set();
  const articleImages = new Set();
  for (const name of [...listingNames, 'archiv/index.html', 'kontakt/index.html', 'serie/index.html', ...seriesNames, ...articleNames]) {
    const page = await readPage(name);
    const meta = (key) => attr(findAll(page, (node) => node.tagName === 'meta' && (attr(node, 'property') === key || attr(node, 'name') === key))[0], 'content');
    assert.equal(meta('og:title'), text(findAll(page, (node) => node.tagName === 'title')[0]));
    assert.equal(meta('twitter:title'), meta('og:title'));
    assert.equal(meta('og:description'), meta('description'));
    assert.equal(meta('twitter:description'), meta('description'));
    assert.equal(meta('og:type'), articleNames.includes(name) ? 'article' : 'website');
    assert.equal(meta('twitter:card'), 'summary_large_image');
    assert.equal(meta('og:image'), meta('twitter:image'));
    assert.equal(meta('og:image:width'), '1200');
    assert.equal(meta('og:image:height'), '630');
    const image = new URL(meta('og:image'));
    assert.equal(image.origin, 'https://izmus.cz');
    assert.equal(new URL(meta('og:url')).origin, image.origin);
    await access(new URL(image.pathname.slice(1), output));
    if (articleNames.includes(name)) {
      assert(image.pathname.startsWith(`/og/${name.replace('/index.html', '')}-`));
      assert.equal(meta('og:image:alt'), meta('og:title'));
      const metadata = await sharp(new URL(image.pathname.slice(1), output).pathname).metadata();
      assert.equal(metadata.format, 'jpeg');
      assert.equal(metadata.width, 1200);
      assert.equal(metadata.height, 630);
      articleImages.add(image.href);
    } else generalImages.add(image.href);
  }
  assert.equal(generalImages.size, 1);
  assert.equal(articleImages.size, published.length);
  const generatedImages = await readdir(new URL('og/', output)).catch((error) => {
    if (error.code === 'ENOENT' && published.length === 0) return [];
    throw error;
  });
  assert.equal(generatedImages.length, published.length);
});

test('output is static, with local styles and local share and map controls', async () => {
  for (const name of [...listingNames, 'archiv/index.html', '404.html', 'kontakt/index.html', 'serie/index.html', ...seriesNames, ...articleNames]) {
    const page = await readPage(name);
    const scripts = findAll(page, (node) => node.tagName === 'script' && attr(node, 'type') !== 'application/ld+json');
    const hasMaps = findAll(page, (node) => hasClass(node, 'route-map')).length > 0;
    const hasShare = articleNames.includes(name);
    assert.equal(findAll(page, (node) => attr(node, 'data-article-share') !== undefined).length, hasShare ? 1 : 0);
    assert.equal(scripts.length, (name === 'archiv/index.html' ? 3 : 2) + (hasMaps ? 1 : 0) + (hasShare ? 1 : 0), name);
    assert.equal(scripts.filter((script) => attr(script, 'data-theme-init') !== undefined).length, 1);
    assert.equal(scripts.filter((script) => attr(script, 'data-floating-logo-init') !== undefined).length, 1);
    const modules = scripts.filter((script) => attr(script, 'src'));
    assert.equal(scripts.filter((script) => attr(script, 'type') === 'module').length, (hasMaps ? 1 : 0) + (hasShare ? 1 : 0));
    for (const module of modules) {
      assert.equal(attr(module, 'type'), 'module');
      assert.match(attr(module, 'src'), /^\/_astro\/[^/]+\.js$/);
      await access(new URL(attr(module, 'src').slice(1), output));
    }
    assert.deepEqual(findAll(page, (node) => node.tagName === 'button' && attr(node, 'data-theme-choice')).map((button) => attr(button, 'data-theme-choice')), ['solarpunk', 'cyberpunk']);
    const styles = findAll(page, (node) => node.tagName === 'link' && attr(node, 'rel') === 'stylesheet');
    assert(styles.length > 0);
    for (const style of styles) await access(new URL(attr(style, 'href').slice(1), output));
  }
  async function inspect(directory) {
    for (const item of await readdir(directory, { withFileTypes: true })) {
      if (item.isDirectory()) await inspect(path.join(directory, item.name));
      else {
        assert(!/\.php$/i.test(item.name), `Unexpected server runtime file: ${item.name}`);
        if (/\.[cm]?js$/i.test(item.name)) assert.equal(directory, path.join(output.pathname, '_astro'), `Script outside bundled assets: ${item.name}`);
      }
    }
  }
  await inspect(output.pathname);
});

test('map worker is bundled as JavaScript for hosts without an mjs MIME mapping', async () => {
  const assets = await readdir(new URL('_astro/', output));
  const workers = assets.filter((name) => name.startsWith('maplibre-gl-worker'));
  const pages = await Promise.all(articleNames.map(readPage));
  const hasMaps = pages.some((page) => findAll(page, (node) => hasClass(node, 'route-map')).length > 0);
  if (!hasMaps) {
    assert.equal(workers.length, 0);
    return;
  }
  assert.equal(workers.length, 1);
  assert.match(workers[0], /\.js$/);
  const scripts = await Promise.all(assets.filter((name) => name.endsWith('.js') && name !== workers[0])
    .map((name) => readFile(new URL(`_astro/${name}`, output), 'utf8')));
  assert(scripts.some((script) => script.includes(workers[0])), 'Map loader must reference the emitted worker');
});


test('article sharing links preserve the canonical URL and title without native sharing', async () => {
  for (const name of articleNames) {
    const page = await readPage(name);
    const panel = findAll(page, (node) => attr(node, 'data-article-share') !== undefined)[0];
    const canonical = attr(panel, 'data-url');
    const title = text(findAll(page, (node) => node.tagName === 'h1')[0]);
    const links = findAll(panel, (node) => node.tagName === 'a');
    assert.equal(links.length, 4);
    const urls = links.map((link) => {
      assert.equal(attr(link, 'target'), '_blank');
      assert.match(attr(link, 'rel'), /noopener/);
      assert(attr(link, 'aria-label'));
      return new URL(attr(link, 'href'));
    });
    assert.deepEqual(urls.map((url) => url.hostname), ['www.facebook.com', 'x.com', 'bsky.app', 'www.linkedin.com']);
    assert.equal(urls[0].searchParams.get('u'), canonical);
    assert.equal(urls[1].searchParams.get('url'), canonical);
    assert.equal(urls[1].searchParams.get('text'), title);
    assert.equal(urls[2].searchParams.get('text'), `${title} ${canonical}`);
    assert.equal(urls[3].searchParams.get('url'), canonical);
    assert.equal(findAll(panel, (node) => attr(node, 'data-share-native') !== undefined).length, 0);
  }
});
