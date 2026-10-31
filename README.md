# izmus.cz

Jaroslav Hrách’s personal blog, built with Astro and MDX. Features an archive, article series, and Solarpunk and Cyberpunk themes.

## Development

Requires Node.js 24 (see `.nvmrc`).

```sh
nvm use
npm ci
npm run dev
```

Open [localhost:4321](http://localhost:4321). To stop a background dev server, run `npm run astro -- dev stop`.

## Checks and build

```sh
npm run check
npm run build
npm run verify
```

Run tests after building: they check the generated pages as well as content handling and interactive behavior. Static output goes to `dist/`, including optimized images and social previews.

## Content

Articles, series, and their images are kept locally and excluded from Git until they are ready for publication:

```text
src/content/posts/<name>/index.mdx
src/content/series/<name>/<name>.mdx
```

A fresh checkout displays an empty site. Keep images beside their MDX files. The frontmatter `slug` determines the article URL; only posts with `status: published` are listed. Content schemas are defined in `src/content.config.ts`. Czech nonbreaking spaces are applied automatically when rendering article text, headings, and excerpts.

MDX supports `Image`, `YouTube`, `Vimeo`, and `Instagram` components. Import local images and pass them to `Image`. The optional `coverImage` supplies article metadata.

Series link to articles through their `entries`. External work uses the `external` frontmatter array (`type`, `publisher`, `url`, `label`); links appear automatically below the article.

## Project layout

- `src/pages/` — routes and static endpoints.
- `src/components/` and `src/layouts/` — shared interface and page layout.
- `src/lib/` — content utilities, metadata, and social image generation.
- `src/assets/` and `src/style.css` — shared assets and styles.
- `public/` — files copied directly to the build, including licenses and Apache’s `.htaccess`.
