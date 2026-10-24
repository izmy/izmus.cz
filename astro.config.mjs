import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import { satteri } from '@astrojs/markdown-satteri';

export default defineConfig({
  site: 'https://izmus.cz',
  output: 'static',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  integrations: [mdx()],
  markdown: { processor: satteri({ features: { smartPunctuation: false } }) },
  server: { host: '127.0.0.1', port: 4321 },
  vite: { server: { strictPort: true } },
  devToolbar: { enabled: false },
});
