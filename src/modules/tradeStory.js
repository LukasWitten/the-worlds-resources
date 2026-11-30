/**
 * Auto-story of the export and import view (EP Phase 2, item 14b; Phase 3):
 * country → its lead goods → their largest buyers or suppliers, one after the other. Same step format as the
 * curated stories (project-1.schema.json, src/modules/story.js), so the
 * presentation mode (C1) can play it without special cases. No UI yet.
 *
 * Element ids: "country:CL" for a country marker, "arc:copper:CL:CN" for an arc.
 */

export const countryId = (code) => `country:${code}`;
export const arcId = (good, from, to) => `arc:${good}:${from}:${to}`;

const pct = (share) => `${Math.round(share * 1000) / 10}%`;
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
      text: `${label(row.good)}: ${pct(row.N)} of ${poss(name(code))} ${flows} and ${pct(row.G)} of world ${flows}${row.rank === 1 ? `, the largest ${isExport ? 'exporter' : 'importer'}` : ''}.`,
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
