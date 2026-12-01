/**
 * Site-wide constants and structured data (JSON-LD) shared by all pages.
 */

import { localPath } from './i18n.js';

export const SITE = {
  name: "The World's Resources",
  url: 'https://www.theworldsresources.org',
  description: 'An open map of global supply chains: follow oil, gas, metals and electricity from the oil field, mine or wind farm to the things you use every day.',
  github: 'https://github.com/LukasWitten/the-worlds-resources',
  email: 'contact@theworldsresources.org',
  ogImage: '/og-image.jpg?v=2',
  ogImageAlt: 'Dark world map with tanker routes from Texas, Venezuela and Canada to Germany, next to the headline: Where does your fuel come from?'
};

/** Main navigation (header; footerOnly items only in the footer) – also used for the footer. */
export const NAV = [
  { href: '/map', label: 'Map', de: 'Karte' },
  { href: '/resources', label: 'Resources', de: 'Rohstoffe' },
  { href: '/supply-chains', label: 'Supply Chains', de: 'Lieferketten' },
  { href: '/stories', label: 'Stories', de: 'Geschichten' },
  { href: '/countries', label: 'Countries', de: 'Länder', footerOnly: true },
  { href: '/routes', label: 'Trade Routes', de: 'Handelsrouten', footerOnly: true },
  { href: '/infrastructure', label: 'Infrastructure', de: 'Infrastruktur', footerOnly: true },
  { href: '/editor', label: 'Editor (beta)', de: 'Editor (Beta)', footerOnly: true },
  { href: '/methodology', label: 'Methodology', de: 'Methodik' },
  { href: '/sources', label: 'Data Sources', de: 'Datenquellen' },
  { href: '/about', label: 'About', de: 'Über uns' }
];

/**
 * Navigation in one language. German links lead to the German page where one
 * exists, otherwise to the English page (marked with hreflang="en").
 */
export const navFor = (lang = 'en') => NAV.map(item => {
  const href = localPath(item.href, lang);
  return { ...item, href, label: lang === 'de' ? item.de : item.label, hreflang: lang === 'de' && href === item.href ? 'en' : undefined };
});

export const absoluteUrl = (path) => new URL(path, SITE.url).href;

/**
 * Clean path of a page as it is served: /map, /sources, / (the build writes
 * map.html and index.html, which Vercel serves without the extension).
 */
export const pagePath = (url) =>
  url.pathname.replace(/(index)?\.html$/, '').replace(/\/$/, '') || '/';

const ORGANIZATION_ID = `${SITE.url}/#organization`;
const WEBSITE_ID = `${SITE.url}/#website`;

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: SITE.name,
    url: `${SITE.url}/`,
    logo: absoluteUrl('/apple-touch-icon.png'),
    email: SITE.email,
    sameAs: [SITE.github]
  };
}

export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: SITE.name,
    url: `${SITE.url}/`,
    description: SITE.description,
    inLanguage: 'en',
    publisher: { '@id': ORGANIZATION_ID }
  };
}

/** crumbs: [{ name, path }] without the homepage, which is always the first item. */
export function breadcrumbJsonLd(crumbs, home = { name: 'Home', path: '/' }) {
  const items = [home, ...crumbs];
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((crumb, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path)
    }))
  };
}
