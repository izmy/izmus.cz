import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { satteri } from '@astrojs/markdown-satteri';
import { czechTypography } from './src/lib/typography.ts';

export default defineConfig({
  site: 'https://izmus.cz',
  output: 'static',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  integrations: [mdx(), sitemap()],
  markdown: { processor: satteri({ features: { smartPunctuation: false }, hastPlugins: [czechTypography] }) },
  server: { host: '127.0.0.1', port: 4321 },
  vite: { server: { strictPort: true } },
  devToolbar: { enabled: false },
});
