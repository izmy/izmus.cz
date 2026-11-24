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

Articles, series, and their images are tracked in Git:

```text
src/content/posts/<name>/index.mdx
src/content/series/<name>/<name>.mdx
```

Keep images beside their MDX files. The frontmatter `slug` determines the article URL; only posts with `status: published` are listed. Content schemas are defined in `src/content.config.ts`. Czech nonbreaking spaces are applied automatically when rendering article text, headings, and excerpts.

MDX supports `Image`, `YouTube`, `Vimeo`, and `Instagram` components. Import local images and pass them to `Image`. The optional `coverImage` supplies article metadata.

### GPX maps

Keep a `.gpx` file next to the article and import it as raw text:

```mdx
import RouteMap from "../../../components/media/RouteMap.astro";
import route from "./vylet.gpx?raw";

<RouteMap gpx={route} />
<RouteMap gpx={route} title="Výlet na kole" />
```

`gpx` is required; `title` is the only optional prop and defaults to the GPX track name. Sport is read from GPX `<type>`: running uses min/km and offers GAP, cycling uses km/h, swimming uses min/100 m and hides elevation. Files without a recognized sport use km/h and do not offer GAP. Missing sensor data is omitted. Statistics come from GPX; official race results belong in the article text.

Files under `src/content/` are automatically discovered for static JSON endpoints. Map data is fetched only as its block approaches the viewport; GPS samples are not embedded in article HTML. Endpoint URLs use a hash of the GPX content, so files with the same name in different articles do not collide. No article-specific registration in `src/lib/` is needed.

Series link to articles through their `entries`. External work uses the `external` frontmatter array (`type`, `publisher`, `url`, `label`); links appear automatically below the article.

## Project layout

- `src/pages/` — routes and static endpoints.
- `src/components/` and `src/layouts/` — shared interface and page layout.
- `src/lib/` — content utilities, metadata, and social image generation.
- `src/assets/` and `src/style.css` — shared assets and styles.
- `public/` — files copied directly to the build, including licenses and Apache’s `.htaccess`.
