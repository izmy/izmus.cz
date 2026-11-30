# izmus.cz

Jaroslav Hrách’s personal space — a blog about life, music, sport, and other excuses to write.

Built with [Astro](https://astro.build/) and MDX, with Solarpunk and Cyberpunk themes. Generates a static site with an archive, article series, optimized images, and social previews.

## Development

Requires Node.js 24.

```sh
nvm use
npm ci
npm run dev
```

Open [localhost:4321](http://localhost:4321).

```sh
npm run check   # Type checking
npm run build   # Generate dist/
npm run verify  # Run tests after building
```

## Content

Articles and series live alongside their images:

```text
src/content/posts/<name>/index.mdx
src/content/series/<name>/<name>.mdx
```

The frontmatter `slug` defines the article URL; `status: published` makes it public. Schemas live in `src/content.config.ts`. Czech typography is applied automatically.

MDX components support images and captions, videos, local Instagram photos, screenshots, and interactive GPX maps. External publications use the `external` frontmatter array; series reference articles through `entries`.

## Deployment

GitHub Actions runs separate build and production deploy jobs on `main`. The checked build is passed as an artifact and uploaded over FTPS. Manual runs are also supported.

In the `production` environment, set variables `FTP_SERVER` and `FTP_SERVER_DIR` (the target directory, ending in `/`), and secrets `FTP_USERNAME` and `FTP_PASSWORD`. Uploads are skipped until both variables are configured.
