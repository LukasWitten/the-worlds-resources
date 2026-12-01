/**
 * Insights (SEO plan section 8): MDX articles in src/content/insights/.
 * Rules without Astro (review gate, paths, Article schema) are in ./insightRules.js.
 *
 * Reviewed versions are built; drafts appear only in `npm run dev`, marked as
 * draft and noindex. A German version without its English original, or a file
 * name that is not a clean slug, fails the build.
 */
import { getCollection } from 'astro:content';
import { insightErrors, isVisible, splitId, insightAlternates, INSIGHT_LANGS } from './insightRules.js';

export { isReviewed, insightPath, insightsIndexPath, publishedDate, modifiedDate, articleJsonLd } from './insightRules.js';

const DEV = import.meta.env.DEV;

let cache;
async function entries() {
  if (cache) return cache;
  const all = await getCollection('insights');
  const errors = insightErrors(all);
  if (errors.length) throw new Error(errors.join('\n'));
  cache = all;
  return all;
}

const date = (e) => (e.data.published_at || e.data.reviewed_at || new Date(0)).getTime();

/** Insights shown in this build in one language, newest first: [{ entry, slug, lang }] */
export async function insightsIn(lang = 'en') {
  return (await entries())
    .map(entry => ({ entry, ...splitId(entry.id) }))
    .filter(i => i.lang === lang && isVisible(i.entry.data, DEV))
    .sort((a, b) => date(b.entry) - date(a.entry));
}

/** hreflang pairs of one insight (only languages shown in this build). */
export async function alternatesOf(slug) {
  return insightAlternates(slug, await entries(), DEV);
}

/** hreflang pairs of the index pages: only languages with at least one insight. */
export async function indexAlternates() {
  const langs = [];
  for (const lang of INSIGHT_LANGS) if ((await insightsIn(lang)).length) langs.push(lang);
  return langs.length > 1 ? langs : [];
}
