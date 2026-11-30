/**
 * Curated stories (project files in public/data/stories/*.twr.json) as static pages:
 * /stories/<id> in English, /de/geschichten/<id> in German (SEO plan, stage B2a).
 *
 * Every step is printed as text with a map image, so the page is complete without
 * JavaScript. The images come from `npm run render:story -- --project … --web`
 * (public/images/stories/<file name>/), the playable version follows with stage C1.
 */

import { readPublicJson } from './data.js';
import { GOODS_PATH } from '../modules/datasets.js';

/** Published stories. `files` maps the page language to the project file. */
export const STORIES = [
  { id: 'lebkuchen', files: { en: 'lebkuchen.twr.json', de: 'lebkuchen.de.twr.json' } }
];

export const storyPath = (id, lang = 'en') => (lang === 'de' ? `/de/geschichten/${id}` : `/stories/${id}`);
export const storiesIndexPath = (lang = 'en') => (lang === 'de' ? '/de/geschichten' : '/stories');

/** hreflang alternates of one story page, or of the stories index (id = null). */
export function storyAlternates(id) {
  const story = id && STORIES.find(s => s.id === id);
  const langs = story ? Object.keys(story.files) : ['en', 'de'];
  return langs.map(lang => ({ lang, path: id ? storyPath(id, lang) : storiesIndexPath(lang) }));
}

const GOOD_LABELS_DE = {
  honey: 'Honig', almonds: 'Mandeln', hazelnuts: 'Haselnüsse', cinnamon: 'Zimt', cloves: 'Nelken',
  nutmeg: 'Muskatnuss & Macis', cardamom: 'Kardamom', ginger: 'Ingwer', cocoa: 'Kakaobohnen'
};

const T = {
  en: {
    stories: 'Stories', step: 'Step', sources: 'Sources', newRoutes: 'New on the map',
    alt: (title, names) => `Map: ${title}${names.length ? `. Highlighted: ${names.join(', ')}` : ''}.`
  },
  de: {
    stories: 'Geschichten', step: 'Schritt', sources: 'Quellen', newRoutes: 'Neu auf der Karte',
    alt: (title, names) => `Karte: ${title}${names.length ? `. Hervorgehoben: ${names.join(', ')}` : ''}.`
  }
};
export const storyText = (lang) => T[lang] || T.en;

/**
 * Everything a story page prints, in the language of its project file:
 * steps with image, legend and sources; the supplier table; the source list.
 */
export function loadStory(id, lang = 'en') {
  const story = STORIES.find(s => s.id === id);
  const file = story?.files[lang];
  if (!file) throw new Error(`No ${lang} version of story ${id}`);
  const project = readPublicJson(`/data/stories/${file}`);
  const catalogue = readPublicJson(GOODS_PATH).goods;
  const t = storyText(lang);

  const nodes = new Map(project.nodes.map(n => [n.id, n]));
  const edges = new Map(project.edges.map(e => [e.id, e]));
  const goodOrder = Object.keys(catalogue);
  const good = (g) => ({
    id: g,
    label: (lang === 'de' && GOOD_LABELS_DE[g]) || catalogue[g]?.label || g,
    color: catalogue[g]?.style?.color || '#e2e8f0',
    icon: catalogue[g]?.style?.icon || ''
  });
  const byCatalogue = (a, b) => goodOrder.indexOf(a) - goodOrder.indexOf(b);
  const sourceIndex = new Map(project.sources.map((s, i) => [s.id, i + 1]));
  const imageDir = `/images/stories/${file.replace(/\.twr\.json$/, '')}`;

  const seen = new Set();
  const steps = project.story.steps.map((step, i) => {
    const added = (step.reveal || []).filter(x => !seen.has(x));
    added.forEach(x => seen.add(x));
    // Goods of the supplier routes this step adds (not the onward leg Hamburg → Nuremberg).
    const newGoods = [...new Set(added.map(x => edges.get(x)).filter(e => e && nodes.get(e.from)?.kind === 'site').map(e => e.goods[0]))]
      .sort(byCatalogue).map(good);
    const focusNames = (step.focus || []).map(x => nodes.get(x)?.name).filter(Boolean);
    return {
      id: step.id,
      anchor: `step-${i + 1}`,
      number: i + 1,
      title: step.title,
      // Keep "25 %" together on narrow screens.
      text: (step.text || '').replace(/(\d) %/g, '$1\u00a0%'),
      image: `${imageDir}/${String(i + 1).padStart(2, '0')}-${step.id}.svg`,
      alt: t.alt(step.title, focusNames),
      goods: newGoods,
      sources: (step.sourceIds || []).map(s => ({ n: sourceIndex.get(s), ...project.sources.find(x => x.id === s) })).filter(s => s.n)
    };
  });

  // Supplier table: every site → Germany edge with a trade share, grouped by good.
  const suppliers = new Map();
  for (const e of project.edges) {
    if (e.qty?.share == null || nodes.get(e.from)?.kind !== 'site') continue;
    const g = e.goods[0];
    if (!suppliers.has(g)) suppliers.set(g, []);
    suppliers.get(g).push({ country: nodes.get(e.from).name, share: e.qty.share, value: e.qty.value, year: e.qty.year });
  }
  // In the order the story introduces the goods.
  const storyOrder = steps.flatMap(s => s.goods.map(g => g.id));
  const table = [...suppliers.entries()].sort(([a], [b]) => storyOrder.indexOf(a) - storyOrder.indexOf(b))
    .map(([g, rows]) => ({ good: good(g), rows: rows.sort((a, b) => b.share - a.share) }));
  const countries = new Set(project.edges.filter(e => nodes.get(e.from)?.kind === 'site').map(e => nodes.get(e.from).country));

  return {
    id,
    lang,
    meta: project.meta,
    steps,
    table,
    countryCount: countries.size,
    sources: project.sources.map((s, i) => ({ n: i + 1, ...s })),
    projectFile: `/data/stories/${file}`,
    ogImage: `${imageDir}/og.png`
  };
}

/** Value in US dollars, short: $364 million / 364 Mio. $ */
export function formatUsd(value, lang = 'en') {
  const m = value / 1e6;
  const digits = m < 10 ? 1 : 0;
  return lang === 'de'
    ? `${m.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits })}\u00a0Mio.\u00a0$`
    : `$${m.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })} million`;
}

export const formatShare = (share, lang = 'en') =>
  lang === 'de' ? `${Math.round(share * 100)}\u00a0%` : `${Math.round(share * 100)}%`;
