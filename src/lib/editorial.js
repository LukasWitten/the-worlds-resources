/**
 * Editorial background texts (SEO plan section 4, E14): Markdown files in
 * src/content/editorial/{countries,resources}/<slug>.md, one per page.
 *
 * A text is published only when it carries `reviewed_by` and `reviewed_at`.
 * Unreviewed drafts appear in `npm run dev` (marked as draft) and never in the
 * build. A file whose slug has no page fails the build, so a typo can't hide a text.
 *
 * German texts (/de/ pages) are reviewed translations in de/{countries,resources}/<slug>.md,
 * named by the English slug. Without one the German page has no background section (E10).
 */
import { getCollection } from 'astro:content';
import { countriesWithPages } from './countries.js';
import { RESOURCES } from './resources.js';

export const isReviewed = (entry) => Boolean(entry.data.reviewed_by && entry.data.reviewed_at);

let cache;
async function entries() {
  if (cache) return cache;
  const all = await getCollection('editorial');
  const known = {
    countries: new Set(countriesWithPages().map(c => c.slug)),
    resources: new Set(RESOURCES.map(r => r.slug))
  };
  for (const entry of all) {
    const [kind, slug] = entry.id.replace(/^de\//, '').split('/');
    if (!known[kind]?.has(slug)) {
      throw new Error(`src/content/editorial/${entry.id}.md: there is no page /${kind}/${slug}. Check the file name against the page URL.`);
    }
  }
  cache = all;
  return all;
}

/**
 * The text for /countries/<slug> or /resources/<slug>, or null (none, or not reviewed outside dev).
 * lang 'de': the German translation of that text (slug stays the English one).
 */
export async function editorialFor(kind, slug, lang = 'en') {
  const id = `${lang === 'de' ? 'de/' : ''}${kind}/${slug}`;
  const entry = (await entries()).find(e => e.id === id);
  if (!entry) return null;
  return isReviewed(entry) || import.meta.env.DEV ? entry : null;
}
