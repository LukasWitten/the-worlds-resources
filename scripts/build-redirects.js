#!/usr/bin/env node
/**
 * Writes the 301 redirects from ISO codes to country pages into vercel.json
 * (SEO plan E3: /countries/de → /countries/germany; German pages, docs/b4-de-plan.md DE.6:
 * /de/laender/de → /de/laender/deutschland). Other redirects are kept.
 * Run after the trade data or the country threshold changes:
 *
 *   npm run data:redirects
 *
 * check-seo.js fails the build if vercel.json and the country pages disagree.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { countriesWithPages, countryPath } from '../src/lib/countries.js';

const FILE = 'vercel.json';
const ISO_SOURCE = /^(\/de\/laender|\/countries)\/[a-z]{2}$/;

const config = JSON.parse(readFileSync(FILE, 'utf-8'));
const kept = (config.redirects || []).filter(r => !ISO_SOURCE.test(r.source));
const generated = countriesWithPages().flatMap(({ code }) => [
  { source: `/countries/${code.toLowerCase()}`, destination: countryPath(code), permanent: true },
  { source: `/de/laender/${code.toLowerCase()}`, destination: countryPath(code, 'de'), permanent: true }
]);
config.redirects = [...kept, ...generated];
writeFileSync(FILE, JSON.stringify(config, null, 2) + '\n');
console.log(`${generated.length} country redirects written to ${FILE} (${kept.length} other redirects kept).`);
