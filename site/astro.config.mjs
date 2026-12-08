// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://chitvaai.com',
  output: 'static',
  trailingSlash: 'ignore',
  compressHTML: true,
  build: {
    // The whole stylesheet is small; inlining removes a render-blocking request.
    inlineStylesheets: 'always',
    // /manifesto -> manifesto.html, which Firebase Hosting serves at /manifesto
    // (firebase.json: cleanUrls, no trailing slash) without a redirect.
    format: 'file',
  },
  devToolbar: { enabled: false },
  vite: {
    build: {
      // Emit the emblem as a real, cacheable file rather than a data: URI in every page.
      assetsInlineLimit: 0,
    },
    server: {
      // Design tokens and shared components live outside site/ (../packages/ui).
      fs: { allow: ['..'] },
    },
  },
});
