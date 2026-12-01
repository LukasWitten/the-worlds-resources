/**
 * /llms.txt: a short, plain-text guide to the site for language models
 * (https://llmstxt.org). Generated at build time from the data and the page list.
 */
import { SITE, absoluteUrl } from '../lib/site.js';
import { siteStats, chainMeta } from '../lib/data.js';
import { SUPPLY_CHAINS, chainHref, supplyChainPath } from '../lib/featured.js';
import { DATASETS, GOODS_PATH } from '../modules/datasets.js';
import { STORIES, loadStory, storyPath } from '../lib/stories.js';
import { RESOURCES, resourcePath } from '../lib/resources.js';
import { countryPath } from '../lib/countries.js';

export function GET() {
  const stats = siteStats();
  const link = (title, path, note) => `- [${title}](${absoluteUrl(path)})${note ? `: ${note}` : ''}`;

  const text = `# ${SITE.name}

> ${SITE.description} Every place and route links to a public source. Data under CC BY 4.0, code under the MIT License.

The map currently covers crude oil, natural gas, lithium, copper and electricity: ${stats.places} places (oil fields, mines, wind farms, ports, refineries, converter stations, storage) and ${stats.routes} routes (pipelines, sea routes, rail and road corridors, power lines); ${stats.sourcedPercent}% of the entries cite a source. It started with Germany's supply and follows the chains back to the countries they come from. Clicking a place on the map highlights its whole supply chain, upstream and downstream.

When citing, please credit "${SITE.name}" and link to the page used.

The tables of every country, resource and trade route page can be downloaded as CSV and JSON, with licence and sources in each file: ${absoluteUrl('/downloads/countries/germany.json')}, ${absoluteUrl('/downloads/resources/lithium.json')}, ${absoluteUrl('/downloads/routes/chile-china-lithium.json')} (pattern /downloads/<countries|resources|routes>/<slug>.json, CSV per table as <slug>-<table>.csv).

## Pages

${link('Resource map', '/map', 'interactive map; every place has its own link, e.g. /map#map/<place-id>')}
${link('Stories', '/stories', 'supply chains told step by step, with trade data and sources')}
${link('Resources', '/resources', 'production (USGS), exports and buyers (CEPII BACI) by country: ' + RESOURCES.map(r => absoluteUrl(resourcePath(r.slug))).join(', '))}
${link('Countries', '/countries', 'resource imports and exports of each country with value, share and partner countries (CEPII BACI); pages at /countries/<name>, e.g. /countries/germany')}
${link('Trade routes', '/routes', 'the largest resource trade routes between countries (≥ $1 billion and ≥ 10% of one side) and the corridors traced on the map; pages at /routes/<origin>-<destination>-<resource>')}
${link('Supply chains', '/supply-chains', 'curated chains from the oil field or mine to the plant, step by step')}
${link('Infrastructure', '/infrastructure', 'index of every place and route; each has a page at /infrastructure/<place-id> with facts, source and its supply chain')}
${link('Methodology', '/methodology', 'data model, how supply chains are traced, checks, limitations')}
${link('Data sources', '/sources', 'every source cited by a place or route, statistical datasets, citation format')}
${link('About', '/about', 'project, principles, contact')}

## German (Deutsch)

German versions of the data pages, with the same figures and sources, written from German templates (no machine translation). Each page links its English counterpart with hreflang. Downloads are the same English files.

${link('Länder', '/de/laender', `German country pages at /de/laender/<German name>, e.g. ${absoluteUrl(countryPath('DE', 'de'))}; the ISO code also works: /de/laender/de`)}
${link('Rohstoffe', '/de/rohstoffe', 'German resource pages: ' + RESOURCES.map(r => absoluteUrl(resourcePath(r.slug, 'de'))).join(', '))}
${link('Handelsrouten', '/de/routen', 'German trade route pages at /de/routen/<origin>-<destination>-<resource>, e.g. /de/routen/norwegen-deutschland-erdgas')}
${link('Infrastruktur', '/de/infrastruktur', 'German pages of every place and route at /de/infrastruktur/<place-id> (same id as in English); facts and supply chain in German, descriptions only where a reviewed German text exists')}
${link('Lieferketten', '/de/lieferketten', 'the curated supply chains in German at /de/lieferketten/<slug> (same slug as in English)')}
${link('Geschichten', '/de/geschichten', 'the stories in German')}

## Supply chains

Each page lists every step with facts and sources; the map link opens the same chain on the interactive map.

${SUPPLY_CHAINS.map(chain => link(chain.title, supplyChainPath(chain.slug), `${chain.route} (${chainMeta(chain.id)}; map: ${absoluteUrl(chainHref(chain.id))})`)).join('\n')}

## Stories

${STORIES.map(({ id }) => {
    const story = loadStory(id, 'en');
    return link(story.meta.title, storyPath(id), `${story.meta.subtitle} (${story.steps.length} steps, trade data ${story.meta.dataYear}; German: ${storyPath(id, 'de')})`);
  }).join('\n')}

## Data

${DATASETS.map(({ id, path }) => link(id, path, 'GeoJSON')).join('\n')}
${link('Goods catalogue', GOODS_PATH, 'JSON')}
- [Source code and data on GitHub](${SITE.github})

## Optional

${link('Legal notice', '/legal')}
${link('Privacy policy', '/privacy')}
`;

  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
