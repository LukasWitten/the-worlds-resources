/**
 * Map state → static page (SEO plan 3.2). The page is the shareable, indexable
 * version of a map state: the map links to it, the page links back into the map.
 *
 * Used in the browser (sidebar, inspector, share button) and in the build
 * (src/pages/data/pages.json.js writes the index, scripts/check-seo.js checks
 * that every entry resolves to a built page). The module has no dependencies,
 * so both can import it.
 *
 * The index lists which pages exist, because not every country or trade flow
 * gets one (thresholds in src/lib/countries.js and src/lib/routes.js):
 *   {
 *     countries:      { CL: 'chile', … }                 ISO code → slug
 *     resources:      { lithium: 'lithium', … }          good id → slug
 *     routes:         { 'lithium|CL|CN': 'chile-china-lithium', … }   good|from|to → slug
 *     infrastructure: ['refinery-rheinland', …]          feature ids
 *     stories:        ['lebkuchen', …]                    curated story ids (English pages)
 *   }
 */

export const PAGE_INDEX_PATH = '/data/pages.json';

export const countryPagePath = (slug) => `/countries/${slug}`;
export const resourcePagePath = (slug) => `/resources/${slug}`;
export const routePagePath = (slug) => `/routes/${slug}`;
export const infrastructurePagePath = (id) => `/infrastructure/${encodeURIComponent(id)}`;
export const storyPagePath = (id, step) => `/stories/${id}${step ? `#step-${step}` : ''}`;

const DIRECTION_ANCHORS = { export: '#exports', import: '#imports' };

/**
 * The page for a map state, or null if there is none.
 * Returns { type, path } with type 'story' | 'infrastructure' | 'country' | 'resource'.
 *
 *   story (+ step)                  → /stories/<id>[#step-<n>]
 *   feature                         → /infrastructure/<id>
 *   country (+ good, + direction)   → /countries/<slug>[#exports|#imports]
 *   view 'good' + good              → /resources/<slug>
 *
 * A good on a country page has no section of its own yet, so it falls back to
 * the country page (both tables list every resource). Trade routes have no
 * map state of their own yet; corridors link to them with routePageFor().
 */
export function pageFor(state, index) {
  if (!state || !index) return null;

  if (state.story) {
    return (index.stories || []).includes(state.story)
      ? { type: 'story', path: storyPagePath(state.story, state.step) }
      : null;
  }

  if (state.feature) {
    return (index.infrastructure || []).includes(state.feature)
      ? { type: 'infrastructure', path: infrastructurePagePath(state.feature) }
      : null;
  }

  const countrySlug = state.country ? index.countries?.[state.country] : null;
  if (countrySlug) {
    return { type: 'country', path: countryPagePath(countrySlug) + (DIRECTION_ANCHORS[state.direction] || '') };
  }

  const resourceSlug = state.view === 'good' && state.good ? index.resources?.[state.good] : null;
  if (resourceSlug) return { type: 'resource', path: resourcePagePath(resourceSlug) };

  return null;
}

/** Page of the trade route origin → destination for one good, or null. */
export function routePageFor(from, to, good, index) {
  const slug = index?.routes?.[`${good}|${from}|${to}`];
  return slug ? routePagePath(slug) : null;
}

let indexPromise;
/** Fetch the index once (browser). Resolves to null if it can't be loaded: the map then shows no page links. */
export function loadPageIndex(path = PAGE_INDEX_PATH) {
  indexPromise ??= fetch(path)
    .then(response => (response.ok ? response.json() : null))
    .catch(() => null);
  return indexPromise;
}
