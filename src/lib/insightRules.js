/**
 * Insights (SEO plan section 8, Phase 4): rules that need no Astro, so the tests
 * (scripts/insights.test.js) and astro.config.mjs can use them.
 *
 * Files: src/content/insights/<slug>.mdx (English) and <slug>.de.mdx (German).
 * A version is published only with `reviewed_by` and `reviewed_at`; drafts show
 * only in `npm run dev`. The German page /de/einblicke/<slug> exists only when
 * its German file is reviewed. How to write one: src/content/insights/README.md
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';

export const INSIGHT_LANGS = ['en', 'de'];
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const isReviewed = (data) => Boolean(data.reviewed_by && data.reviewed_at);

/** Shown in this build? Reviewed always, drafts only on the dev server. */
export const isVisible = (data, dev = false) => isReviewed(data) || dev;

/** Collection id ("lithium-in-batteries", "lithium-in-batteries.de") → { slug, lang } */
export function splitId(id) {
  const m = id.match(/^(.*?)(?:\.([a-z]{2}))?$/);
  return { slug: m[1], lang: m[2] || 'en' };
}

export const insightsIndexPath = (lang = 'en') => (lang === 'de' ? '/de/einblicke' : '/insights');
export const insightPath = (slug, lang = 'en') => `${insightsIndexPath(lang)}/${slug}`;

/**
 * Checks the whole collection; returns a list of error messages (empty = fine).
 * entries: [{ id, data }]
 */
export function insightErrors(entries) {
  const errors = [];
  const ids = new Set(entries.map(e => e.id));
  for (const { id } of entries) {
    const { slug, lang } = splitId(id);
    const file = `src/content/insights/${id}.mdx`;
    if (!INSIGHT_LANGS.includes(lang)) errors.push(`${file}: unknown language "${lang}" (use <slug>.mdx for English, <slug>.de.mdx for German)`);
    if (!SLUG_PATTERN.test(slug)) errors.push(`${file}: the file name must be lowercase words joined by hyphens (it becomes the URL)`);
    if (lang !== 'en' && !ids.has(slug)) errors.push(`${file}: a translation needs the English original src/content/insights/${slug}.mdx`);
  }
  return errors;
}

/**
 * The language versions of one insight that are shown in this build, as
 * hreflang pairs: [{ lang, path }]. A single version gets no alternates.
 * entries: [{ id, data }]
 */
export function insightAlternates(slug, entries, dev = false) {
  const langs = INSIGHT_LANGS.filter(lang => {
    const entry = entries.find(e => e.id === (lang === 'en' ? slug : `${slug}.${lang}`));
    return entry && isVisible(entry.data, dev);
  });
  return langs.length > 1 ? langs.map(lang => ({ lang, path: insightPath(slug, lang) })) : [];
}

const isoDate = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d));

/** First publication: `published_at`, else the review date. */
export const publishedDate = (data) => data.published_at || data.reviewed_at || null;
/** Last change: `updated_at`, else the publication date. */
export const modifiedDate = (data) => data.updated_at || publishedDate(data);

/**
 * schema.org Article for an insight page (SEO plan 5.4: author, datePublished,
 * dateModified, image, citation of the sources).
 */
export function articleJsonLd({ data, slug, lang, site, image, original = null }) {
  const url = new URL(insightPath(slug, lang), site).href;
  const published = publishedDate(data);
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: data.title,
    description: data.description,
    inLanguage: lang,
    url,
    mainEntityOfPage: url,
    image: new URL(image, site).href,
    ...(published && { datePublished: isoDate(published), dateModified: isoDate(modifiedDate(data)) }),
    author: { '@type': 'Person', name: data.author },
    ...(data.reviewed_by && { reviewedBy: { '@type': 'Person', name: data.reviewed_by } }),
    publisher: { '@id': `${site}/#organization` },
    license: 'https://creativecommons.org/licenses/by/4.0/',
    citation: data.sources.map(s => s.url),
    ...(original && { translationOfWork: { '@id': new URL(insightPath(slug, original), site).href } })
  };
}

/**
 * For astro.config.mjs (sitemap), which cannot use astro:content: the published
 * insight pages read straight from the files, as { path: { lastmod, alternates } }.
 * Reads only the simple `key: value` lines of the frontmatter.
 */
export function publishedInsightPages(dir) {
  if (!existsSync(dir)) return {};
  const files = readdirSync(dir).filter(f => f.endsWith('.mdx') && !f.startsWith('_'));
  const entries = files.map(f => {
    const front = readFileSync(new URL(f, dir), 'utf-8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
    const data = Object.fromEntries([...front.matchAll(/^([a-z_]+):[ \t]*(.*?)[ \t]*$/gm)]
      .map(([, key, value]) => [key, value.replace(/^(['"])(.*)\1$/, '$2')]).filter(([, value]) => value));
    return { id: f.replace(/\.mdx$/, ''), data };
  });
  const pages = {};
  for (const { id, data } of entries) {
    if (!isReviewed(data)) continue;
    const { slug, lang } = splitId(id);
    const alternates = insightAlternates(slug, entries);
    pages[insightPath(slug, lang)] = { lastmod: modifiedDate(data), alternates };
  }
  // Index pages: built for each language with a published insight, paired when both exist
  const langs = INSIGHT_LANGS.filter(lang => Object.keys(pages).some(p => p.startsWith(`${insightsIndexPath(lang)}/`)));
  const indexAlternates = langs.length > 1 ? langs.map(lang => ({ lang, path: insightsIndexPath(lang) })) : [];
  for (const lang of langs) pages[insightsIndexPath(lang)] = { lastmod: null, alternates: indexAlternates };
  return pages;
}
