/**
 * Pages that exist in more than one language (hreflang, docs/b4-de-plan.md).
 * One list for the <link rel="alternate"> tags (BaseLayout), the language switch
 * in the navigation and the sitemap (astro.config.mjs). check:seo tests that every
 * pair is built and points both ways.
 *
 * Server side only (reads the data files).
 */
import { STORIES, storyAlternates } from './stories.js';
import { countriesWithPages, countryPath } from './countries.js';
import { RESOURCES, resourcePath } from './resources.js';
import { allRoutes, routeHref } from './routes.js';
import { allInfrastructure, infrastructurePath, isIndexable } from './infrastructure.js';
import { SUPPLY_CHAINS, supplyChainPath, hasGermanText } from './featured.js';

const pair = (en, de) => [{ lang: 'en', path: en }, { lang: 'de', path: de }];

const groups = [
  pair('/', '/de'),
  pair('/methodology', '/de/methodik'),
  pair('/sources', '/de/quellen'),
  pair('/about', '/de/ueber-uns'),
  pair('/legal', '/de/impressum'),
  pair('/privacy', '/de/datenschutz'),
  storyAlternates(null),
  ...STORIES.map(s => storyAlternates(s.id)),
  pair('/countries', '/de/laender'),
  ...countriesWithPages().map(c => pair(countryPath(c.code), countryPath(c.code, 'de'))),
  pair('/resources', '/de/rohstoffe'),
  ...RESOURCES.map(r => pair(resourcePath(r.slug), resourcePath(r.slug, 'de'))),
  pair('/routes', '/de/routen'),
  ...allRoutes().map(r => pair(routeHref(r), routeHref(r, 'de'))),
  pair('/infrastructure', '/de/infrastruktur'),
  pair('/supply-chains', '/de/lieferketten'),
  // Place and chain pages pair up only once both are indexed (the German one needs the owner's German text)
  ...allInfrastructure().map(f => f.properties).filter(p => isIndexable(p) && isIndexable(p, 'de'))
    .map(p => pair(infrastructurePath(p.id), infrastructurePath(p.id, 'de'))),
  ...SUPPLY_CHAINS.filter(hasGermanText).map(c => pair(supplyChainPath(c.slug), supplyChainPath(c.slug, 'de')))
];

/** path → [{ lang, path }] of every language version, including the page itself. */
export const ALTERNATES = Object.fromEntries(
  groups.filter(group => group.length > 1).flatMap(group => group.map(({ path }) => [path, group]))
);
