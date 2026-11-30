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

import { trade, REST_OF_WORLD } from './trade.js';
import { goods } from './goods.js';
import { escapeHtml } from './html.js';
import { arcLine, arcWidth } from './mapStyle.js';
import { exportStory, countryId, arcId } from './tradeStory.js';
import { pageFor, routePageFor } from './pages.js';

const COUNTRIES_PATH = '/data/reference/countries.json';
const ARC_BUYERS = 10;
const PANEL_BUYERS = 5;
const LEADER_RING = '#fbbf24';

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
    this.map.setTrade({
      type: 'FeatureCollection',
      features: [...this.markerFeatures(direction, selected, row), ...this.arcFeatures(selected, row, direction)]
    });
    if (selected && profile) {
      this.showPanel(profile, row, direction);
      this.story = direction === 'export'
        ? exportStory(profile, { anchor: c => this.anchor(c), name: c => this.name(c), label: g => goods.label(g) })
        : null;
      this.focusArcs(selected, row, direction);
    } else {
      if (this.inspector.panelKind === 'trade') this.inspector.hide();
      this.story = null;
    }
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
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: at },
        properties: {
          id: countryId(code),
          kind: 'country',
          code,
          _color: goods.color(lead.good),
          _ring: lead.leader ? LEADER_RING : '#0b0f19',
          _ringWidth: lead.leader ? 2.5 : 1.5,
          _radius: isSelected ? 9 : 6,
          _dim: Boolean(selected) && !isSelected && !partners.has(code),
          _tip: `<div class="text-xs font-sans"><strong class="text-white">${e(this.name(code))}</strong><br>`
            + `<span class="text-slate-300">${e(goods.icon(lead.good))} ${e(goods.label(lead.good))}${lead.leader ? ' · <span class="text-amber-300">global leader</span>' : ''}</span></div>`
        }
      });
    }
    return features;
  }

  /** Arcs from the selected country to the largest partners for the chosen good. */
  arcFeatures(selected, row, direction) {
    if (!selected || !row) return [];
    const home = this.anchor(selected);
    if (!home) return [];
    const color = goods.color(row.good);
    return row.partners
      .filter(([c]) => c !== REST_OF_WORLD && this.anchor(c))
      .slice(0, ARC_BUYERS)
      .map(([code, value, share]) => {
        const [from, to] = direction === 'export' ? [selected, code] : [code, selected];
        return {
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: arcLine(this.anchor(from), this.anchor(to)) },
          properties: {
            id: arcId(row.good, from, to),
            kind: 'arc',
            _color: color,
            _width: arcWidth(share),
            _tip: `<div class="text-xs font-sans"><strong class="text-white">${e(this.name(from))} → ${e(this.name(to))}</strong><br>`
              + `<span class="text-slate-300">${e(goods.label(row.good))}: ${usd(value)} · ${pct(share)}</span><br>`
              + `<span class="text-slate-500">Trade relation, not a transport route</span></div>`
          }
        };
      });
  }

  /** Fit the selected country and its arcs (with their curves) into the part of the map beside the panel. */
  focusArcs(selected, row, direction = 'export') {
    const arcs = this.arcFeatures(selected, row, direction);
    const points = arcs.length ? arcs.flatMap(f => f.geometry.coordinates) : [this.anchor(selected)].filter(Boolean);
    this.map.fitPoints(points);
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

    const goodButton = (r) => {
      const active = r.good === row?.good;
      return `<button type="button" data-trade-good="${e(r.good)}" class="w-full text-left rounded-xl border px-3 py-2.5 transition cursor-pointer ${active ? 'border-indigo-500/70 bg-indigo-950/50' : 'border-slate-800 hover:border-slate-600 bg-slate-900/40'}">
        <span class="flex items-center gap-2 text-sm font-semibold text-white">
          <span class="inline-block w-2.5 h-2.5 rounded-full" style="background:${goods.color(r.good)}"></span>
          ${e(goods.label(r.good))}
          ${r.leader ? '<span class="ml-auto text-[10px] font-semibold uppercase tracking-wider text-amber-300">Global leader</span>' : ''}
        </span>
        <span class="block text-xs text-slate-400 mt-1">${usd(r.valueUsd)} · ${pct(r.N)} of ${isExport ? 'exports' : 'imports'} · ${pct(r.G)} of world ${isExport ? 'exports' : 'imports'} · #${r.rank} worldwide</span>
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
        ${!isExport && row.hhi != null ? `<p class="text-xs text-slate-400 mt-2">Supplier concentration (HHI): ${row.hhi.toFixed(2)}</p>` : ''}`;
    }

    const html = `
      <div class="sticky top-0 z-20 flex items-center justify-between px-6 py-4 bg-cardbg/95 backdrop-blur-md border-b border-slate-800 shrink-0">
        <span class="px-2.5 py-1 text-xs rounded-full bg-indigo-950 text-indigo-300 border border-indigo-800">${isExport ? '📤 Exports' : '📥 Imports'} · ${profile.meta.year}</span>
        <button type="button" data-close-panel class="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 border border-transparent hover:border-slate-700 transition cursor-pointer" title="Close" aria-label="Close">
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>
      <div class="flex-1 overflow-y-auto px-6 py-5 text-slate-200">
        <h2 class="text-2xl font-bold text-white">${e(this.name(code))}</h2>
        <p class="text-sm text-slate-400 mt-1">${isExport ? 'Exports' : 'Imports'} of all goods: ${usd(total)} in ${profile.meta.year}</p>
        <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400 mt-6 mb-2">Lead resources</h3>
        ${lead.length ? `<div class="space-y-2">${lead.map(goodButton).join('')}</div>` : '<p class="text-sm text-slate-400">No resource above the thresholds (≥ $100 million and ≥ 2% of the country\'s trade or ≥ 5% of world trade).</p>'}
        ${others.length ? `<details class="mt-3"><summary class="text-xs text-slate-400 cursor-pointer">More resources (${others.length})</summary><div class="space-y-2 mt-2">${others.map(goodButton).join('')}</div></details>` : ''}
        ${partnersHtml}
        <p class="text-xs text-slate-500 mt-6 leading-relaxed">Arcs show trade relations between countries, not transport routes. Values in US dollars, ${profile.meta.year}. Source: CEPII BACI 202601 (Etalab 2.0); goods are counted for the country they were shipped from.</p>
        ${page ? `<a href="${e(page.path)}" class="mt-4 flex items-center justify-between rounded-xl border border-slate-700 hover:border-slate-500 hover:bg-slate-800/60 px-4 py-3 text-sm text-slate-200 transition"><span>All figures for ${e(this.name(code))}</span><span aria-hidden="true">→</span></a>` : ''}
      </div>`;

    this.inspector.showPanel(html, {
      kind: 'trade',
      onClose: () => this.setState({ country: null }),
      bind: (el) => el.querySelectorAll('[data-trade-good]').forEach(btn => {
        btn.addEventListener('click', () => this.setState({ good: btn.dataset.tradeGood }));
      })
    });
  }
}

export const tradeView = new TradeView();
