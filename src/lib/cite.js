/**
 * "Cite this page" (SEO plan 1.6, Phase 3): a plain-text citation and a BibTeX
 * entry for an entity page, naming the data it is built from.
 *
 * The year is the build year; there is no "updated on" date, so the page
 * content (and IndexNow) only changes when the data does.
 */
import { SITE, absoluteUrl } from './site.js';

export const AUTHOR = `${SITE.name} contributors`;

/** BibTeX key: twr-<path without slashes>, e.g. twr-countries-germany. */
const bibKey = (path) => `twr-${path.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`;
/** Escape the characters BibTeX treats specially. */
const bib = (s) => s.replace(/[\\{}]/g, '').replace(/([&%$#_])/g, '\\$1');

/**
 * @param {object} page
 * @param {string} page.title  page title as shown in the browser tab (without the site name)
 * @param {string} page.path   site path, e.g. /countries/germany
 * @param {string} page.data   the data behind the page, e.g. "CEPII BACI 2024"
 * @param {string} [page.dataLabel] word before the data: 'data' (default) or 'source'
 * @param {number} [page.year] citation year (default: build year)
 * @param {string} [page.lang] 'en' (default) or 'de'
 */
export function citation({ title, path, data, dataLabel = 'data', year = new Date().getFullYear(), lang = 'en' }) {
  const url = absoluteUrl(path);
  const author = lang === 'de' ? `${SITE.name} – Mitwirkende` : AUTHOR;
  const text = `${author} (${year}). ${title}. ${SITE.name}. ${url} (${dataLabel}: ${data}; CC BY 4.0).`;
  const bibtex = [
    `@misc{${bibKey(path)},`,
    `  author       = {{${bib(author)}}},`,
    `  title        = {${bib(title)}},`,
    `  year         = {${year}},`,
    `  howpublished = {${bib(SITE.name)}},`,
    `  url          = {${url}},`,
    `  note         = {${dataLabel.charAt(0).toUpperCase() + dataLabel.slice(1)}: ${bib(data)}. ${lang === 'de' ? 'Lizenz' : 'License'}: CC BY 4.0}`,
    '}'
  ].join('\n');
  return { text, bibtex, url };
}
