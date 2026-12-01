/**
 * Supply mix, depth 1 (stage A4, EP Phase 4 item 18; method in
 * map-extension-analysis.md 4.5 and /methodology#supply-mix):
 *
 *   supply(A)        = production(A) + imports(A)            (tonnes)
 *   mix(B in A)      = imports(A ← B) / supply(A),  mix(A in A) = production(A) / supply(A)
 *   import reliance  = net imports / (production + net imports), 0 for net exporters
 *
 * Only for goods where production and trade count the same thing (gross
 * tonnes of the same product); docs/a4-country-profile-plan.md lists why the
 * others are left out. The result is modelled, not observed:
 *  - imports by supplier are split by value (BACI gives each partner's value;
 *    equal unit values are assumed),
 *  - production and trade are the same year, but stocks and re-exports are ignored.
 */

/** Goods with comparable production and trade: the production table's unit and how it becomes tonnes. */
export const COMPARABLE = {
  crude_oil: { unit: 'kb/d', toTonnes: (q) => (q * 1000 * 365) / 7.33, note: 'production converted at 7.33 barrels per tonne' },
  natural_gas: { unit: 'bcm', toTonnes: (q) => q * 0.73e6, note: 'production converted at 0.73 million t per billion m³; pipeline gas is incompletely recorded in the trade data' },
  iron_ore: { unit: 'kt', toTonnes: (q) => q * 1e3 },
  bauxite: { unit: 'kt', toTonnes: (q) => q * 1e3 },
  aluminium: { unit: 'kt', toTonnes: (q) => q * 1e3 },
  silicon: { unit: 'kt', toTonnes: (q) => q * 1e3, note: 'silicon metal only, ferrosilicon is not counted' },
  graphite: { unit: 't', toTonnes: (q) => q }
};

export const isComparable = (good) => Object.hasOwn(COMPARABLE, good);

/**
 * good:       good id
 * production: { qty, unit } in the table unit (production.of), or null when the country has none listed
 * imports:    by-country row of the import list ({ qty, partners: [[code, valueUsd, share]] }) or null
 * exports:    by-country row of the export list ({ qty }) or null
 * Returns null when the good is not comparable or nothing is known; otherwise
 *   { supply, domestic, mix: [{ code, share }] (largest first, 'ZZ' = rest),
 *     reliance, netImports, productionT, importsT, exportsT, note }
 */
export function supplyMix({ good, country, production = null, imports = null, exports = null }) {
  const rule = COMPARABLE[good];
  // A production table in another unit than expected would give wrong tonnes: leave it out
  if (!rule || (production && production.unit !== rule.unit)) return null;
  const productionT = production ? rule.toTonnes(production.qty) : 0;
  const importsT = imports?.qty || 0;
  const exportsT = exports?.qty || 0;
  const supply = productionT + importsT;
  if (!(supply > 0)) return null;
  const mix = (imports?.partners || [])
    .filter(([code]) => code !== country)
    .map(([code, , share]) => ({ code, share: (importsT * share) / supply }))
    .filter(m => m.share > 0)
    .sort((a, b) => b.share - a.share);
  const netImports = importsT - exportsT;
  const reliance = netImports <= 0 ? 0 : netImports / (productionT + netImports);
  return { supply, domestic: productionT / supply, mix, reliance, netImports, productionT, importsT, exportsT, note: rule.note || '' };
}

/**
 * Trading hub: a country that exports much more of a good than it produces
 * while importing a lot of it (Netherlands and crude oil, Singapore and oil).
 * Returns the ratio exports / production (Infinity without production), or null.
 */
export function hubRatio({ productionT = 0, importsT = 0, exportsT = 0, exportsUsd = 0 }) {
  if (exportsUsd < 1e9 || exportsT <= 0) return null;
  if (importsT < 0.25 * exportsT) return null;
  if (productionT >= 0.25 * exportsT) return null;
  return productionT > 0 ? exportsT / productionT : Infinity;
}
