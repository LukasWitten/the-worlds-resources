/**
 * Auto-story of the export and import view (EP Phase 2, item 14b; Phase 3):
 * country → its lead goods → their largest buyers or suppliers, one after the other. Same step format as the
 * curated stories (project-1.schema.json, src/modules/story.js), so the
 * presentation mode (C1) can play it without special cases. No UI yet.
 *
 * Element ids: "country:CL" for a country marker, "arc:copper:CL:CN" for an arc.
 */

import { bundledArcs, arcWidth } from './mapStyle.js';
import { netOpposite } from './trade.js';

export const countryId = (code) => `country:${code}`;
export const arcId = (good, from, to) => `arc:${good}:${from}:${to}`;

const pct = (share) => `${Math.round(share * 1000) / 10}%`;
const money = (usd) => (usd >= 1e9 ? `$${Math.round(usd / 1e8) / 10} billion` : `$${Math.round(usd / 1e6)} million`);
/** "Chile's", "the United States'" */
const poss = (name) => (name.endsWith('s') ? `${name}'` : `${name}'s`);

/** [[w, s], [e, n]] around a set of [lon, lat] points, with a margin in degrees. */
function boundsAround(points, margin = 4) {
  const lons = points.map(p => p[0]);
  const lats = points.map(p => p[1]);
  return [
    [Math.min(...lons) - margin, Math.max(-80, Math.min(...lats) - margin)],
    [Math.max(...lons) + margin, Math.min(80, Math.max(...lats) + margin)]
  ];
}

/**
 * profile:   by-country profile (public/data/trade/<year>/by-country/<CC>.json)
 * anchor:    code → [lon, lat] (countries.json), or undefined
 * name:      code → country name
 * label:     good id → label
 * buyers:    partners shown per good (default 3)
 * goods:     goods to tell (default: the profile's top goods in this direction)
 * direction: 'export' (country → goods → buyers) or 'import' (country → goods → suppliers)
 */
export function tradeStory(profile, { anchor, name, label, buyers = 3, goods = null, direction = 'export' }) {
  const isExport = direction === 'export';
  const code = profile.meta.country;
  const home = anchor(code);
  if (!home) return null;
  const list = profile[isExport ? 'exports' : 'imports'] || [];
  const byGood = new Map(list.map(r => [r.good, r]));
  const lead = (goods || profile.top[direction]).map(g => byGood.get(g)).filter(Boolean);
  const total = profile.totals[isExport ? 'exportUsd' : 'importUsd'];
  const verb = isExport ? 'exported' : 'imported';
  const flows = isExport ? 'exports' : 'imports';
  const netText = (row) => {
    const opposite = netOpposite(row, direction);
    return opposite ? ` On balance it ${isExport ? 'imports' : 'exports'} more: ${money(opposite)} net in ${profile.meta.year}.` : '';
  };
  const steps = [{
    id: 'country',
    title: name(code),
    text: lead.length
      ? `${name(code)} ${verb} goods worth $${Math.round(total / 1e9)} billion in ${profile.meta.year}.`
      : `${name(code)} has no resource ${isExport ? 'export' : 'import'} above the thresholds.`,
    camera: { center: home, zoom: 2 },
    transition: 'fly',
    reveal: [countryId(code)],
    focus: [countryId(code)]
  }];
  for (const row of lead) {
    steps.push({
      id: `good-${row.good}`,
      title: label(row.good),
      text: `${label(row.good)}: ${pct(row.N)} of ${poss(name(code))} ${flows} and ${pct(row.G)} of world ${flows}${row.rank === 1 ? `, the largest ${isExport ? 'exporter' : 'importer'}` : ''}.${netText(row)}`,
      camera: { center: home, zoom: 2 },
      transition: 'fly',
      reveal: [],
      focus: [countryId(code)]
    });
    const partners = row.partners.filter(([c]) => c !== 'ZZ' && anchor(c)).slice(0, buyers);
    for (const [other, , share] of partners) {
      const [from, to] = isExport ? [code, other] : [other, code];
      steps.push({
        id: `${isExport ? 'buyer' : 'supplier'}-${row.good}-${other}`,
        title: `${label(row.good)} ${isExport ? '→' : '←'} ${name(other)}`,
        text: isExport ? `${name(other)} bought ${pct(share)} of it.` : `${name(other)} supplied ${pct(share)} of it.`,
        camera: { bounds: boundsAround([home, anchor(other)]) },
        transition: 'fly',
        reveal: [countryId(other), arcId(row.good, from, to)],
        focus: [countryId(code), countryId(other), arcId(row.good, from, to)],
        durationMs: 3500
      });
    }
  }
  return { steps };
}

/** Export view: country → its lead exports → their largest buyers. */
export const exportStory = (profile, ctx) => tradeStory(profile, { ...ctx, direction: 'export' });

/** Import view: country → its lead imports → their largest suppliers. */
export const importStory = (profile, ctx) => tradeStory(profile, { ...ctx, direction: 'import' });

const BACI = {
  id: 'baci',
  publisher: 'CEPII BACI',
  title: 'BACI – International Trade Database at the Product-Level',
  url: 'https://www.cepii.fr/CEPII/en/bdd_modele/bdd_modele_item.asp?id=37'
};

/**
 * The auto-story as a scene for the presentation mode (storyScene.js): the
 * story plus a dot for every country it names and an arc for every trade
 * relation, bundled at the country like in the export and import view.
 * Arcs have no `ends`: they light up only in the step that tells them.
 *
 * ctx: as tradeStory, plus color (good id → colour)
 */
export function tradeScene(profile, ctx) {
  const { anchor, name, color = () => '#e2e8f0', buyers = 3, direction = 'export' } = ctx;
  const story = tradeStory(profile, { ...ctx, buyers, direction });
  if (!story) return null;
  const isExport = direction === 'export';
  const code = profile.meta.country;
  const home = anchor(code);
  const elements = new Map([[countryId(code), { kind: 'node', coords: home, name: name(code), color: '#f8fafc', hub: true }]]);
  const list = profile[isExport ? 'exports' : 'imports'] || [];
  const byGood = new Map(list.map(r => [r.good, r]));
  const lead = (ctx.goods || profile.top[direction]).map(g => byGood.get(g)).filter(Boolean);
  for (const row of lead) {
    const partners = row.partners.filter(([c]) => c !== 'ZZ' && anchor(c)).slice(0, buyers);
    const lines = bundledArcs(home, partners.map(([c]) => anchor(c)));
    partners.forEach(([other, , share], i) => {
      const [from, to] = isExport ? [code, other] : [other, code];
      if (!elements.has(countryId(other))) {
        elements.set(countryId(other), { kind: 'node', coords: anchor(other), name: name(other), color: color(row.good) });
      }
      elements.set(arcId(row.good, from, to), {
        kind: 'line',
        coords: isExport ? lines[i] : [...lines[i]].reverse(),
        color: color(row.good),
        width: Math.min(7, 0.8 * arcWidth(share))
      });
    });
  }
  for (const step of story.steps) step.sourceIds = ['baci'];
  return {
    story,
    elements,
    sources: new Map([['baci', BACI]]),
    meta: {
      title: isExport ? `What ${name(code)} exports` : `What ${name(code)} imports`,
      language: 'en',
      dataYear: profile.meta.year
    }
  };
}
