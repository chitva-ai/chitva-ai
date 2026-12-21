// @ts-check
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import { minifySync } from 'vite';

/**
 * Astro ships `is:inline` scripts exactly as written, comments included. They are on
 * every page (theme, palette), so minify them in the built HTML. Only a bare `<script>`
 * matches: JSON-LD has a type, bundled scripts have a src and are minified already.
 * @type {import('astro').AstroIntegration}
 */
const minifyInlineScripts = {
  name: 'minify-inline-scripts',
  hooks: {
    'astro:build:done': ({ dir }) => {
      for (const file of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
        if (!file.endsWith('.html')) continue;
        const url = new URL(file, dir);
        const html = readFileSync(url, 'utf8').replace(/(<script>)([\s\S]*?)(?=<\/script>)/g, (_, tag, code) => {
          const out = minifySync('inline.js', code, { module: false });
          if (out.errors.length) throw new Error(`${file}: ${out.errors[0].message}`);
          return tag + out.code.trim();
        });
        writeFileSync(url, html);
      }
    },
  },
};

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
  integrations: [minifyInlineScripts],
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
