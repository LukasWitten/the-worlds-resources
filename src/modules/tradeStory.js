/**
 * Auto-story of the export view (EP Phase 2, item 14b): country → its lead
 * goods → their largest buyers, one after the other. Same step format as the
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
 * profile:  by-country profile (public/data/trade/<year>/by-country/<CC>.json)
 * anchor:   code → [lon, lat] (countries.json), or undefined
 * name:     code → country name
 * label:    good id → label
 * buyers:   buyers shown per good (default 3)
 * goods:    goods to tell (default: the profile's top export goods)
 */
export function exportStory(profile, { anchor, name, label, buyers = 3, goods = null }) {
  const code = profile.meta.country;
  const home = anchor(code);
  if (!home) return null;
  const byGood = new Map(profile.exports.map(r => [r.good, r]));
  const lead = (goods || profile.top.export).map(g => byGood.get(g)).filter(Boolean);
  const steps = [{
    id: 'country',
    title: name(code),
    text: lead.length
      ? `${name(code)} exported goods worth $${Math.round(profile.totals.exportUsd / 1e9)} billion in ${profile.meta.year}.`
      : `${name(code)} has no resource export above the thresholds.`,
    camera: { center: home, zoom: 2 },
    transition: 'fly',
    reveal: [countryId(code)],
    focus: [countryId(code)]
  }];
  for (const row of lead) {
    steps.push({
      id: `good-${row.good}`,
      title: label(row.good),
      text: `${label(row.good)}: ${pct(row.N)} of ${poss(name(code))} exports and ${pct(row.G)} of world exports${row.rank === 1 ? ', the largest exporter' : ''}.`,
      camera: { center: home, zoom: 2 },
      transition: 'fly',
      reveal: [],
      focus: [countryId(code)]
    });
    const partners = row.partners.filter(([c]) => c !== 'ZZ' && anchor(c)).slice(0, buyers);
    for (const [to, , share] of partners) {
      steps.push({
        id: `buyer-${row.good}-${to}`,
        title: `${label(row.good)} → ${name(to)}`,
        text: `${name(to)} bought ${pct(share)} of it.`,
        camera: { bounds: boundsAround([home, anchor(to)]) },
        transition: 'fly',
        reveal: [countryId(to), arcId(row.good, code, to)],
        focus: [countryId(code), countryId(to), arcId(row.good, code, to)],
        durationMs: 3500
      });
    }
  }
  return { steps };
}
