import { readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import mdx from '@astrojs/mdx';
import { ALTERNATES } from './src/lib/site.js';
import { DATASETS } from './src/modules/datasets.js';
import { STORIES, storyPath } from './src/lib/stories.js';
import { noindexInfrastructurePaths } from './src/lib/infrastructure.js';
import { publishedInsightPages } from './src/lib/insightRules.js';

// Reuse the production security headers from vercel.json for `astro preview`, so the Content-Security-Policy is tested locally before deploying.
// Only the site-wide rule: the preview server cannot match paths, and rules for single paths
// (e.g. X-Robots-Tag: noindex on /downloads/) must not reach every page.
const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf-8'));
const securityHeaders = Object.fromEntries(
  vercel.headers.filter(rule => rule.source === '/((?!embed/).*)').flatMap(rule => rule.headers).map(h => [h.key, h.value])
);

// Date of the latest data update, for the sitemap of the pages built from the data
const dataUpdated = DATASETS
  .map(({ path }) => JSON.parse(readFileSync(new URL(`./public${path}`, import.meta.url), 'utf-8')).metadata?.last_updated)
  .filter(Boolean)
  .sort()
  .at(-1);
const DATA_PAGES = new Set(['/', '/map', '/sources', '/infrastructure']);
// Entity pages below the minimum content are built but not indexed
const NOINDEX = new Set([...noindexInfrastructurePaths(), '/editor']);
// Story pages: last change of their project file (meta.modified)
const STORY_MODIFIED = Object.fromEntries(STORIES.flatMap(({ id, files }) => Object.entries(files).map(([lang, file]) => [
  storyPath(id, lang),
  JSON.parse(readFileSync(new URL(`./public/data/stories/${file}`, import.meta.url), 'utf-8')).meta.modified
])));

// Published insights (src/content/insights): last change and language versions
const INSIGHTS = publishedInsightPages(new URL('./src/content/insights/', import.meta.url));

export default defineConfig({
  site: 'https://www.theworldsresources.org',
  // /map, /sources … without trailing slash; Vercel serves map.html as /map (cleanUrls)
  trailingSlash: 'never',
  build: {
    format: 'file'
  },
  integrations: [
    mdx(),
    sitemap({
      filter: (page) => !page.endsWith('/404') && !new URL(page).pathname.startsWith('/embed/') && !NOINDEX.has(new URL(page).pathname.replace(/\/$/, '')),
      serialize(item) {
        const path = new URL(item.url).pathname.replace(/\/$/, '') || '/';
        if ((DATA_PAGES.has(path) || path.startsWith('/infrastructure/')) && dataUpdated) item.lastmod = dataUpdated;
        if (STORY_MODIFIED[path]) item.lastmod = STORY_MODIFIED[path];
        if (INSIGHTS[path]?.lastmod) item.lastmod = INSIGHTS[path].lastmod;
        const alternates = ALTERNATES[path] || (INSIGHTS[path]?.alternates.length ? INSIGHTS[path].alternates : null);
        if (alternates) {
          item.links = alternates.map(({ lang, path: altPath }) => ({
            lang,
            url: new URL(altPath, 'https://www.theworldsresources.org').href
          }));
        }
        return item;
      }
    })
  ],
  // Only for `astro preview`: the dev server needs inline scripts for hot reloading
  server: ({ command }) => ({
    headers: command === 'preview' ? securityHeaders : {}
  }),
  vite: {
    build: {
      // The CSP allows only scripts from our own origin (script-src 'self'):
      // never inline scripts or assets into the HTML.
      assetsInlineLimit: 0
    }
  }
});
