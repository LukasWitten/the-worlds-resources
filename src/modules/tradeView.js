/**
 * Export view (EP Phase 2, stage A2): one marker per country in the colour of
 * its lead export good, a gold ring for global leaders; a click opens the
 * country panel with its lead goods and draws arcs to the buyers of the chosen
 * good. Data: public/data/trade/<year>/ (CEPII BACI), loaded via trade.js.
 *
 * Built for goods in general, not only raw resources (item 14), and for both
 * directions: the import view (A3) only needs its button and texts.
 * Arcs are trade relations, not transport routes; the panel says so.
 */

import { trade, REST_OF_WORLD, netOpposite } from './trade.js';
import { goods } from './goods.js';
import { escapeHtml } from './html.js';
import { bundledArcs, arcWidth } from './mapStyle.js';
import { supplyChain } from './supplyChain.js';
import { dataService } from './dataService.js';
import { getEdgeColor } from './colors.js';
import { tradeStory, tradeScene, countryId, arcId } from './tradeStory.js';
import { pageFor, routePageFor } from './pages.js';
import { production, amount, tonnes } from './production.js';
import { supplyMix, hubRatio } from './supply.js';

const COUNTRIES_PATH = '/data/reference/countries.json';
const ARC_BUYERS = 10;
const PANEL_BUYERS = 5;
const LEADER_RING = '#fbbf24';
export const NET_OPPOSITE_RING = '#cbd5e1';

const e = escapeHtml;

export function usd(value) {
  if (value >= 1e9) return `$${(value / 1e9).toFixed(value >= 1e10 ? 0 : 1).replace(/\.0$/, '')} bn`;
  if (value >= 1e6) return `$${Math.round(value / 1e6).toLocaleString('en-US')} m`;
  return `$${Math.round(value / 1e3).toLocaleString('en-US')} k`;
}
export const pct = (share) => {
  const p = share * 100;
  return p >= 10 ? `${Math.round(p)}%` : p >= 0.1 ? `${p.toFixed(1).replace(/\.0$/, '')}%` : '<0.1%';
};

class TradeView {
  constructor() {
    this.meta = null;
    this.world = {};
    this.countries = {};
    this.story = null;
    /** Set by the app: map controller, inspector, page index and how to change the state. */
    this.map = null;
    this.inspector = null;
    this.pageIndex = null;
    this.setState = null;
  }

  /** Meta, top goods per country and the country list (small files, loaded with the map). */
  async load() {
    const [meta, world, ref] = await Promise.all([
      trade.meta(),
      trade.world(),
      fetch(COUNTRIES_PATH).then(r => (r.ok ? r.json() : { countries: {} }))
    ]);
    this.meta = meta;
    this.world = world || {};
    this.countries = ref.countries || {};
  }

  isCountry(code) {
    return Boolean(code && this.world[code]);
  }

  hasGood(good) {
    return Boolean(good && this.meta?.goods && Object.hasOwn(this.meta.goods, good));
  }

  name(code) {
    return this.countries[code]?.name || code;
  }

  anchor(code) {
    return this.countries[code]?.anchor || null;
  }

  /** Draw the view for a state (view 'trade'); clears the trade layers otherwise. */
  async render(state) {
    if (state.view !== 'trade') {
      this.map.setTrade(null);
      if (this.inspector.panelKind === 'trade') this.inspector.hide();
      return;
    }
    const token = (this.token = (this.token || 0) + 1);
    const direction = state.direction || 'export';
    const selected = state.country;
    let profile = null;
    let row = null;
    if (selected) {
      profile = await trade.country(selected);
      if (token !== this.token) return; // a newer state is being drawn
      const list = profile?.[direction === 'export' ? 'exports' : 'imports'] || [];
      row = list.find(r => r.good === state.good) || list.find(r => r.good === profile.top[direction][0]) || list[0] || null;
    }
    await this.loadCorridorFlows(selected, row, direction);
    if (token !== this.token) return;
    this.map.setTrade({
      type: 'FeatureCollection',
      features: [
        ...this.arcFeatures(selected, row, direction),
        ...this.routeFeatures(selected, row, direction),
        ...this.markerFeatures(direction, selected, row)
      ]
    });
    if (selected && profile) {
      await production.load();
      if (token !== this.token) return;
      this.showPanel(profile, row, direction);
      this.story = tradeStory(profile, { direction, anchor: c => this.anchor(c), name: c => this.name(c), label: g => goods.label(g) });
      this.focusArcs(selected, row, direction);
    } else {
      if (this.inspector.panelKind === 'trade') this.inspector.hide();
      this.story = null;
    }
  }

  /** Scene of the auto-story of a state (country, direction) for the presentation mode; null without a country. */
  async storyScene(state) {
    if (state.view !== 'trade' || !this.isCountry(state.country)) return null;
    const direction = state.direction || 'export';
    const profile = await trade.country(state.country);
    if (!profile) return null;
    const scene = tradeScene(profile, {
      direction,
      anchor: c => this.anchor(c),
      name: c => this.name(c),
      label: g => goods.label(g),
      color: g => goods.color(g)
    });
    const page = pageFor({ view: 'trade', country: state.country, direction }, this.pageIndex);
    if (scene && page) scene.pageHref = () => page.path;
    return scene;
  }

  /** One marker per country with a lead good in this direction. */
  markerFeatures(direction, selected, row) {
    const partners = new Set((row?.partners || []).slice(0, ARC_BUYERS).map(([c]) => c));
    const features = [];
    for (const [code, top] of Object.entries(this.world)) {
      const lead = top[direction]?.[0];
      const at = this.anchor(code);
      if (!lead || !at) continue;
      const isSelected = code === selected;
      const opposite = netOpposite(lead, direction) > 0;
      const notes = [
        lead.leader ? '<span class="text-amber-300">global leader</span>' : '',
        opposite ? `<span class="text-slate-400">net ${direction === 'export' ? 'importer' : 'exporter'}</span>` : ''
      ].filter(Boolean).map(n => ` · ${n}`).join('');
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: at },
        properties: {
          id: countryId(code),
          kind: 'country',
          code,
          _color: goods.color(lead.good),
          // Gold ring for a global leader wins over the light ring of a net importer (exporter)
          _ring: lead.leader ? LEADER_RING : opposite ? NET_OPPOSITE_RING : '#0b0f19',
          _ringWidth: lead.leader ? 2.5 : 1.5,
          _radius: isSelected ? 9 : 6,
          _dim: Boolean(selected) && !isSelected && !partners.has(code),
          _tip: `<div class="text-xs font-sans"><strong class="text-white">${e(this.name(code))}</strong><br>`
            + `<span class="text-slate-300">${e(goods.icon(lead.good))} ${e(goods.label(lead.good))}${notes}</span></div>`
        }
      });
    }
    return features;
  }

  /** Arcs from the selected country to the largest partners for the chosen good, bundled at the country. */
  arcFeatures(selected, row, direction) {
    if (!selected || !row) return [];
    const home = this.anchor(selected);
    if (!home) return [];
    const color = goods.color(row.good);
    const partners = row.partners
      .filter(([c]) => c !== REST_OF_WORLD && c !== selected && this.anchor(c))
      .slice(0, ARC_BUYERS);
    const curated = new Set(this.corridorsFor(selected, row.good, direction).map(c => c.partner));
    const lines = bundledArcs(home, partners.map(([c]) => this.anchor(c)));
    return partners.map(([code, value, share], i) => {
      const [from, to] = direction === 'export' ? [selected, code] : [code, selected];
      const hasRoute = curated.has(code);
      return {
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: direction === 'export' ? lines[i] : [...lines[i]].reverse() },
        properties: {
          id: arcId(row.good, from, to),
          kind: 'arc',
          _color: color,
          _width: arcWidth(share),
          // Where the real route is drawn, the arc steps back
          _opacity: hasRoute ? 0.35 : 0.85,
          _tip: `<div class="text-xs font-sans"><strong class="text-white">${e(this.name(from))} → ${e(this.name(to))}</strong><br>`
            + `<span class="text-slate-300">${e(goods.label(row.good))}: ${usd(value)} · ${pct(share)}</span><br>`
            + `<span class="text-slate-500">${hasRoute ? 'Trade relation; the solid line shows the transport route' : 'Trade relation, not a transport route'}</span></div>`
        }
      };
    });
  }

  /**
   * Curated corridors (supplyChain.corridors()) that carry the chosen good between
   * the selected country and a trade partner, in the view's direction:
   * [{ partner, corridor, value, share, rank }]. Value, share and rank come from
   * all bilateral flows of the good (loaded by loadCorridorFlows); null where
   * the trade data records no flow of at least $1 million.
   */
  corridorsFor(selected, good, direction) {
    if (!selected || !good) return [];
    let list;
    try {
      list = supplyChain.corridors();
    } catch {
      return [];
    }
    const flows = this.corridorFlows?.key === `${selected}|${good}|${direction}` ? this.corridorFlows.byPartner : new Map();
    return list
      .filter(c => c.good === good && c.from !== c.to && (direction === 'export' ? c.from === selected : c.to === selected))
      .map(c => {
        const partner = direction === 'export' ? c.to : c.from;
        const flow = flows.get(partner);
        return { partner, corridor: c, value: flow?.value ?? null, share: flow?.share ?? null, rank: flow?.rank ?? null };
      });
  }

  /** Bilateral flows of the good for the selected country, where curated corridors need their figures. */
  async loadCorridorFlows(selected, row, direction) {
    this.corridorFlows = null;
    if (!row || !this.corridorsFor(selected, row.good, direction).length) return;
    const flows = await trade.flowsOf(row.good, { country: selected, direction }).catch(() => []);
    const byPartner = new Map();
    flows
      .filter(f => f.from !== REST_OF_WORLD && f.to !== REST_OF_WORLD)
      .sort((a, b) => b.valueUsd - a.valueUsd)
      .forEach((f, i) => {
        const partner = direction === 'export' ? f.to : f.from;
        byPartner.set(partner, { value: f.valueUsd, share: row.valueUsd ? f.valueUsd / row.valueUsd : null, rank: i + 1 });
      });
    this.corridorFlows = { key: `${selected}|${row.good}|${direction}`, byPartner };
  }

  /** The real transport routes of those corridors (curated lines from the infrastructure data). */
  routeFeatures(selected, row, direction) {
    if (!selected || !row) return [];
    const features = [];
    const seen = new Set();
    for (const { partner, corridor } of this.corridorsFor(selected, row.good, direction)) {
      for (const id of corridor.ids) {
        const f = dataService.getFeatureById(id);
        const type = f?.geometry?.type;
        if (!f || seen.has(id) || (type !== 'LineString' && type !== 'MultiLineString')) continue;
        seen.add(id);
        const p = f.properties || {};
        const parts = type === 'MultiLineString' ? f.geometry.coordinates : [f.geometry.coordinates];
        for (const coordinates of parts) {
          features.push({
            type: 'Feature',
            geometry: { type: 'LineString', coordinates },
            properties: {
              id: `route:${id}`,
              kind: 'route',
              _color: getEdgeColor(f),
              _tip: `<div class="text-xs font-sans"><strong class="text-white">${e(p.name || 'Route')}</strong><br>`
                + `<span class="text-slate-300">Transport route ${e(this.name(corridor.from))} → ${e(this.name(corridor.to))}</span><br>`
                + `<span class="text-slate-500">Curated from operator and agency sources</span></div>`
            }
          });
        }
      }
    }
    return features;
  }

  /** Fit the selected country and its arcs (with their curves) into the part of the map beside the panel. */
  focusArcs(selected, row, direction = 'export') {
    this.focused = { selected, row, direction };
    const arcs = [...this.arcFeatures(selected, row, direction), ...this.routeFeatures(selected, row, direction)];
    const points = arcs.length ? arcs.flatMap(f => f.geometry.coordinates) : [this.anchor(selected)].filter(Boolean);
    this.map.fitPoints(points);
  }

  /** Fit the last focused country again (e.g. after the bottom sheet changed its height). */
  refocus() {
    if (this.focused) {
      const { selected, row, direction } = this.focused;
      this.focusArcs(selected, row, direction);
    }
  }

  /**
   * Import view: how concentrated the suppliers are (Herfindahl-Hirschman index,
   * the sum of the squared supplier shares: 1 = a single supplier). Bands as in
   * the US merger guidelines: below 0.15 spread, 0.15–0.25 moderate, above 0.25 concentrated.
   */
  concentrationHtml(row) {
    const hhi = row.hhi;
    const [label, color, note] = hhi > 0.25
      ? ['Concentrated', '#f87171', 'A few suppliers deliver most of it']
      : hhi >= 0.15
        ? ['Moderately concentrated', '#fbbf24', 'Some suppliers weigh heavily']
        : ['Spread', '#34d399', 'Many suppliers, none dominates'];
    // 1/HHI: the number of equal suppliers that would give the same concentration
    const equal = hhi > 0 ? Math.round(1 / hhi) : null;
    const like = equal ? `; as concentrated as ${equal >= 10 ? 'ten or more' : `about ${equal}`} equal supplier${equal === 1 ? '' : 's'}` : '';
    return `
        <div class="mt-4 rounded-xl border border-slate-800 bg-slate-900/40 px-3 py-2.5">
          <div class="flex items-center gap-2 text-sm">
            <span class="inline-block w-2.5 h-2.5 rounded-full shrink-0" style="background:${color}"></span>
            <span class="font-semibold text-white">Supplier concentration: ${label}</span>
            <span class="ml-auto shrink-0 tabular-nums text-slate-300" title="Herfindahl-Hirschman index">HHI ${hhi.toFixed(2)}</span>
          </div>
          <p class="text-xs text-slate-400 mt-1 leading-relaxed">${note}${like}. ${row.partnerCount} supplier countries in ${this.meta?.year || 'the data year'}.</p>
        </div>`;
  }

  /** Panel section: curated transport routes drawn on the map for this good. */
  routesHtml(code, row, direction) {
    const list = this.corridorsFor(code, row.good, direction);
    if (!list.length) return '';
    const isExport = direction === 'export';
    const items = list.map(({ partner, value, share, rank }) => {
      const [from, to] = isExport ? [code, partner] : [partner, code];
      const figures = value != null
        ? `${usd(value)}${share != null ? ` · ${pct(share)}` : ''} · #${rank} ${isExport ? 'buyer' : 'supplier'}`
        : `under $1 million in ${this.meta?.year || 'the data year'}`;
      return `<li class="flex items-center gap-2"><span class="inline-block w-4 h-[3px] rounded-full shrink-0 ring-1 ring-white/70" style="background:${goods.color(row.good)}"></span><span class="min-w-0"><span class="block text-slate-200">${e(this.name(from))} → ${e(this.name(to))}</span><span class="block text-xs tabular-nums text-slate-400">${figures}</span></span></li>`;
    }).join('');
    return `
        <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400 mt-6 mb-2">Transport routes on the map</h3>
        <ul class="space-y-1.5 text-sm">${items}</ul>
        <p class="text-xs text-slate-500 mt-2 leading-relaxed">Solid lines show how the ${e(goods.label(row.good).toLowerCase())} actually travels: pipelines, sea routes and terminals we have mapped from operator and agency sources.</p>`;
  }

  /**
   * Supply mix, depth 1 (A4, EP item 18): own production plus imports by supplier,
   * and the import reliance; only for goods whose production and trade count the
   * same thing (supply.js). In the export view a trading hub gets a short note.
   */
  supplyHtml(profile, row, direction) {
    if (!row) return '';
    const code = profile.meta.country;
    const find = (list) => (profile[list] || []).find(r => r.good === row.good) || null;
    const imports = find('imports');
    const exports = find('exports');
    const prod = production.of(row.good, code, profile.meta.year);
    const m = supplyMix({ good: row.good, country: code, production: prod, imports, exports });
    if (!m) return '';
    const label = goods.label(row.good).toLowerCase();
    const how = '<a href="/methodology#supply-mix" class="underline hover:text-slate-300">How it is calculated</a>';
    if (direction === 'export') {
      const ratio = hubRatio({ ...m, exportsUsd: exports?.valueUsd || 0 });
      if (ratio === null) return '';
      return `
        <div class="mt-4 rounded-xl border border-slate-800 bg-slate-900/40 px-3 py-2.5">
          <p class="text-sm font-semibold text-white">Trading hub for ${e(label)}</p>
          <p class="text-xs text-slate-400 mt-1 leading-relaxed">${e(this.name(code))} exported ${e(tonnes(m.exportsT, 't'))} and imported ${e(tonnes(m.importsT, 't'))} in ${profile.meta.year}, but produced ${m.productionT ? e(tonnes(m.productionT, 't')) : 'none'}${ratio !== Infinity && ratio >= 2 ? `: exports were ${Math.round(ratio)} times its production` : ''}. Much of what it exports was imported first. ${how}.</p>
        </div>`;
    }
    const color = goods.color(row.good);
    const shown = m.mix.filter(x => x.code !== REST_OF_WORLD).slice(0, 5);
    const rest = 1 - m.domestic - shown.reduce((sum, x) => sum + x.share, 0);
    const bar = [
      m.domestic > 0 ? `<span style="width:${(m.domestic * 100).toFixed(2)}%;background:#e2e8f0" class="h-full" title="Own production"></span>` : '',
      ...shown.map((x, i) => `<span style="width:${(x.share * 100).toFixed(2)}%;background:${color};opacity:${1 - i * 0.15}" class="h-full"></span>`)
    ].join('');
    const item = (name, share, swatch) => `<li class="flex items-baseline gap-2"><span class="inline-block w-2 h-2 rounded-full shrink-0" style="background:${swatch}"></span><span class="text-slate-200">${name}</span><span class="ml-auto w-12 text-right tabular-nums text-slate-300">${pct(share)}</span></li>`;
    return `
        <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400 mt-6 mb-2 flex items-center gap-2">Where the ${e(label)} comes from <span class="normal-case tracking-normal font-semibold text-[10px] px-1.5 py-0.5 rounded bg-amber-950/60 text-amber-300 border border-amber-800/60">estimated</span></h3>
        <div class="flex h-2.5 rounded-full overflow-hidden bg-slate-800 mb-3">${bar}</div>
        <ul class="space-y-1.5 text-sm">
          ${item(`Own production${prod ? '' : ' (none listed)'}`, m.domestic, '#e2e8f0')}
          ${shown.map(x => item(e(this.name(x.code)), x.share, color)).join('')}
          ${rest > 0.001 ? `<li class="flex items-baseline gap-2 text-slate-500"><span class="w-2"></span><span>Other suppliers</span><span class="ml-auto w-12 text-right tabular-nums">${pct(rest)}</span></li>` : ''}
        </ul>
        <p class="text-sm text-slate-200 mt-3"><strong class="text-white">Import reliance: ${pct(m.reliance)}</strong> <span class="text-slate-400">of what it uses (net imports ÷ production plus net imports)</span></p>
        <p class="text-xs text-slate-500 mt-1.5 leading-relaxed">Production plus imports in tonnes, ${profile.meta.year}${m.note ? `; ${e(m.note)}` : ''}. Imports are split by supplier according to their value. Stocks are not counted. Sources: ${prod ? `${e(prod.source.label)}, ` : ''}CEPII BACI. ${how}.</p>`;
  }

  /**
   * Country profile (A4, EP item 16): every resource with its exports, imports,
   * balance and the country's own production side by side. Production keeps its
   * unit and year (USGS, EIA); it is not converted or added to trade.
   */
  profileHtml(profile) {
    const exportsBy = new Map((profile.exports || []).map(r => [r.good, r]));
    const importsBy = new Map((profile.imports || []).map(r => [r.good, r]));
    const ids = [...new Set([...exportsBy.keys(), ...importsBy.keys()])];
    const code = profile.meta.country;
    const rows = ids.map(good => {
      const ex = exportsBy.get(good)?.valueUsd || 0;
      const im = importsBy.get(good)?.valueUsd || 0;
      return { good, ex, im, prod: production.of(good, code, profile.meta.year) };
    }).filter(r => r.ex >= 1e8 || r.im >= 1e8 || r.prod)
      .sort((a, b) => Math.max(b.ex, b.im) - Math.max(a.ex, a.im));
    if (!rows.length) return '';
    const money = (v) => (v ? usd(v) : '–');
    const line = (r) => {
      const net = r.ex - r.im;
      const prod = r.prod
        ? `<span class="block">${e(amount(r.prod.qty, r.prod.unit))}</span><span class="block text-[10px] text-slate-500">#${r.prod.rank} · ${r.prod.year} · ${e(r.prod.source.short)}</span>`
        : '<span class="text-slate-600">–</span>';
      return `<tr class="border-t border-slate-800 align-top">
        <th scope="row" class="py-1.5 pr-2 text-left font-normal"><span class="inline-block w-2 h-2 rounded-full mr-1.5" style="background:${goods.color(r.good)}"></span>${e(goods.label(r.good))}</th>
        <td class="py-1.5 px-1 text-right tabular-nums">${money(r.ex)}</td>
        <td class="py-1.5 px-1 text-right tabular-nums">${money(r.im)}</td>
        <td class="py-1.5 px-1 text-right tabular-nums ${net >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${net >= 0 ? '+' : '−'}${usd(Math.abs(net))}</td>
        <td class="py-1.5 pl-1 text-right tabular-nums">${prod}</td>
      </tr>`;
    };
    const table = (list) => `<table class="w-full text-xs text-slate-300">
        <thead><tr class="text-[10px] uppercase tracking-wider text-slate-500">
          <th scope="col" class="pb-1 text-left font-semibold">Resource</th>
          <th scope="col" class="pb-1 px-1 text-right font-semibold">Exports</th>
          <th scope="col" class="pb-1 px-1 text-right font-semibold">Imports</th>
          <th scope="col" class="pb-1 px-1 text-right font-semibold">Balance</th>
          <th scope="col" class="pb-1 pl-1 text-right font-semibold">Production</th>
        </tr></thead>
        <tbody>${list.map(line).join('')}</tbody>
      </table>`;
    const shown = rows.slice(0, 8);
    const rest = rows.slice(8);
    return `
        <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400 mt-6 mb-2">Country profile</h3>
        ${table(shown)}
        ${rest.length ? `<details class="mt-2"><summary class="text-xs text-slate-400 cursor-pointer">Profile: ${rest.length} more resources</summary><div class="mt-2">${table(rest)}</div></details>` : ''}
        <p class="text-xs text-slate-500 mt-2 leading-relaxed">Trade in US dollars, ${profile.meta.year} (CEPII BACI). Production in its own unit, with the country's world rank (USGS Mineral Commodity Summaries 2026: metal content, usable ore or smelter output; U.S. EIA: crude oil in barrels per day, natural gas in m³, coal in tonnes of all ranks including lignite, which the trade figures leave out).</p>`;
  }

  showPanel(profile, row, direction) {
    const code = profile.meta.country;
    const isExport = direction === 'export';
    const key = isExport ? 'exports' : 'imports';
    const total = profile.totals[isExport ? 'exportUsd' : 'importUsd'];
    const leadIds = profile.top[direction];
    const list = profile[key];
    const lead = leadIds.map(g => list.find(r => r.good === g)).filter(Boolean);
    const others = list.filter(r => !leadIds.includes(r.good) && r.valueUsd >= 1e8).sort((a, b) => b.valueUsd - a.valueUsd);
    const page = pageFor({ view: 'trade', country: code, direction }, this.pageIndex);
    const year = profile.meta.year;

    const goodButton = (r) => {
      const active = r.good === row?.good;
      const opposite = netOpposite(r, direction);
      return `<button type="button" data-trade-good="${e(r.good)}" class="w-full text-left rounded-xl border px-3 py-2.5 transition cursor-pointer ${active ? 'border-indigo-500/70 bg-indigo-950/50' : 'border-slate-800 hover:border-slate-600 bg-slate-900/40'}">
        <span class="flex items-center gap-2 text-sm font-semibold text-white">
          <span class="inline-block w-2.5 h-2.5 rounded-full" style="background:${goods.color(r.good)}"></span>
          ${e(goods.label(r.good))}
          ${r.leader ? '<span class="ml-auto text-[10px] font-semibold uppercase tracking-wider text-amber-300">Global leader</span>' : ''}
          ${opposite ? `<span class="${r.leader ? '' : 'ml-auto '}text-[10px] font-semibold uppercase tracking-wider text-slate-300">Net ${isExport ? 'importer' : 'exporter'}</span>` : ''}
        </span>
        <span class="block text-xs text-slate-400 mt-1">${usd(r.valueUsd)} · ${pct(r.N)} of ${isExport ? 'exports' : 'imports'} · ${pct(r.G)} of world ${isExport ? 'exports' : 'imports'} · #${r.rank} by ${isExport ? 'export' : 'import'} value, ${year}</span>
        ${opposite ? `<span class="block text-xs text-slate-300 mt-1">${isExport ? 'Imports exceed exports' : 'Exports exceed imports'} by ${usd(opposite)} in ${year}.</span>` : ''}
      </button>`;
    };

    let partnersHtml = '';
    if (row) {
      const shown = row.partners.filter(([c]) => c !== REST_OF_WORLD).slice(0, PANEL_BUYERS);
      const rest = 1 - shown.reduce((s, [, , share]) => s + share, 0);
      const bar = shown.map(([, , share], i) => `<span style="width:${(share * 100).toFixed(2)}%;background:${goods.color(row.good)};opacity:${1 - i * 0.15}" class="h-full"></span>`).join('');
      partnersHtml = `
        <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400 mt-6 mb-2">${isExport ? 'Largest buyers' : 'Largest suppliers'} of ${e(goods.label(row.good).toLowerCase())}</h3>
        <div class="flex h-2.5 rounded-full overflow-hidden bg-slate-800 mb-3">${bar}</div>
        <ol class="space-y-1.5 text-sm">
          ${shown.map(([c, value, share]) => {
            const route = isExport ? routePageFor(code, c, row.good, this.pageIndex) : routePageFor(c, code, row.good, this.pageIndex);
            return `<li class="flex items-baseline gap-2"><span class="text-slate-200">${e(this.name(c))}</span>${route ? `<a href="${e(route)}" class="text-xs text-indigo-300 hover:text-indigo-200">route →</a>` : ''}<span class="ml-auto tabular-nums text-slate-300">${usd(value)}</span><span class="w-12 text-right tabular-nums text-slate-400">${pct(share)}</span></li>`;
          }).join('')}
          ${rest > 0.001 ? `<li class="flex items-baseline gap-2 text-slate-500"><span>Rest of the world (${row.partnerCount - shown.length} countries)</span><span class="ml-auto w-12 text-right tabular-nums">${pct(rest)}</span></li>` : ''}
        </ol>
        ${this.supplyHtml(profile, row, direction)}
        ${this.routesHtml(code, row, direction)}
        ${!isExport && row.hhi != null ? this.concentrationHtml(row) : ''}`;
    }

    const html = `
      <div class="sticky top-0 z-20 flex items-center justify-between px-6 py-4 bg-cardbg/95 backdrop-blur-md border-b border-slate-800 shrink-0">
        <div class="inline-flex rounded-full border border-slate-700 bg-slate-900/60 p-0.5 text-xs" role="group" aria-label="Direction">
          ${[['export', '📤 Exports'], ['import', '📥 Imports']].map(([d, label]) => `<button type="button" data-trade-direction="${d}" aria-pressed="${d === direction}" class="px-2.5 py-1 rounded-full transition cursor-pointer ${d === direction ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'}">${label}</button>`).join('')}
          <span class="px-2 py-1 text-slate-500">${profile.meta.year}</span>
        </div>
        <button type="button" data-close-panel class="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 border border-transparent hover:border-slate-700 transition cursor-pointer" title="Close" aria-label="Close">
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>
      <div class="flex-1 overflow-y-auto px-6 py-5 text-slate-200">
        <h2 class="text-2xl font-bold text-white">${e(this.name(code))}</h2>
        <p class="text-sm text-slate-400 mt-1">${isExport ? 'Exports' : 'Imports'} of all goods: ${usd(total)} in ${profile.meta.year}</p>
        ${lead.length ? `<button type="button" data-play-story class="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 border border-indigo-500 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-indigo-600/30 transition cursor-pointer"><span aria-hidden="true">▶</span> Play as a story</button>` : ''}
        <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400 mt-6 mb-2">Lead resources</h3>
        ${lead.length ? `<div class="space-y-2">${lead.map(goodButton).join('')}</div>` : '<p class="text-sm text-slate-400">No resource above the thresholds (≥ $100 million and ≥ 2% of the country\'s trade or ≥ 5% of world trade).</p>'}
        ${others.length ? `<details class="mt-3"><summary class="text-xs text-slate-400 cursor-pointer">More resources (${others.length})</summary><div class="space-y-2 mt-2">${others.map(goodButton).join('')}</div></details>` : ''}
        ${partnersHtml}
        ${this.profileHtml(profile)}
        <p class="text-xs text-slate-500 mt-6 leading-relaxed">Arcs show trade relations between countries, not transport routes. Values in US dollars, ${profile.meta.year}. Source: CEPII BACI 202601 (Etalab 2.0); goods are counted for the country they were shipped from.</p>
        ${page ? `<a href="${e(page.path)}" class="mt-4 flex items-center justify-between rounded-xl border border-slate-700 hover:border-slate-500 hover:bg-slate-800/60 px-4 py-3 text-sm text-slate-200 transition"><span>All figures for ${e(this.name(code))}</span><span aria-hidden="true">→</span></a>` : ''}
      </div>`;

    this.inspector.showPanel(html, {
      kind: 'trade',
      onClose: () => this.setState({ country: null }),
      bind: (el) => {
        el.querySelectorAll('[data-trade-good]').forEach(btn => {
          btn.addEventListener('click', () => this.setState({ good: btn.dataset.tradeGood }));
        });
        // Exports ⇄ imports of the same country; the good stays if it is traded in the other direction too
        el.querySelectorAll('[data-trade-direction]').forEach(btn => {
          btn.addEventListener('click', () => {
            if (btn.dataset.tradeDirection !== direction) this.setState({ direction: btn.dataset.tradeDirection });
          });
        });
        el.querySelector('[data-play-story]')?.addEventListener('click', () => this.setState({ story: 'trade', step: 1 }));
      }
    });
  }
}

export const tradeView = new TradeView();
