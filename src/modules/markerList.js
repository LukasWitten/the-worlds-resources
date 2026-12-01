/**
 * Accessible list of the markers on the map (stage A2, "zugängliche Markerliste"):
 * the country markers of the export and import view and the places of the
 * resource views, as a list of buttons in the sidebar. Keyboard and screen
 * reader users reach every marker here; activating an entry selects it the
 * same way a click on the map does, and a live region announces the choice.
 *
 * tradeMarkerItems() and placeMarkerItems() build the entries (pure, tested in
 * scripts/marker-list.test.js); MarkerList renders them.
 */

import { escapeHtml } from './html.js';
import { netOpposite } from './trade.js';

const TYPE_LABELS = {
  oil_field: 'Oil field',
  extraction_site: 'Extraction site',
  power_plant: 'Power plant',
  import_hub: 'Port or import terminal',
  processing_hub: 'Processing',
  storage_hub: 'Storage',
  transit_point: 'Shipping approach'
};

/** Labels of the source of the trade data, by sourceId in meta.provenance. */
export const TRADE_SOURCES = { 'baci-202601': 'CEPII BACI' };

/**
 * One entry per country marker of the export (import) view, largest value of its
 * lead good first. world: { CL: { export: [{ good, valueUsd, leader, netUsd }], … } }
 * as in world.json; only countries with a lead good and a map anchor get a marker.
 */
export function tradeMarkerItems(world, { direction = 'export', year = null, rankingYears = [], source = 'CEPII BACI', selected = null, anchor, name, label, money }) {
  const isExport = direction === 'export';
  const items = [];
  for (const [code, top] of Object.entries(world || {})) {
    const lead = top?.[direction]?.[0];
    if (!lead || !anchor(code)) continue;
    const opposite = netOpposite(lead, direction);
    const notes = [];
    if (lead.leader) notes.push(`Global leader in ${label(lead.good).toLowerCase()} ${isExport ? 'exports' : 'imports'}`);
    if (opposite) {
      notes.push(`Net ${isExport ? 'importer' : 'exporter'}: ${isExport ? 'imports exceed exports' : 'exports exceed imports'} by ${money(opposite)}${year ? ` in ${year}` : ''}`);
    }
    const valueUsd = Number.isFinite(lead.valueUsd) ? lead.valueUsd : null;
    const flow = isExport ? 'exports' : 'imports';
    // The lead good is chosen on the average of the ranking years; in the latest year it may be missing
    if (valueUsd === 0 && rankingYears.length > 1) {
      notes.push(`Lead ${isExport ? 'export' : 'import'} by the ${rankingYears[0]}–${rankingYears.at(-1)} average`);
    }
    items.push({
      id: `country:${code}`,
      kind: 'country',
      code,
      name: name(code),
      detail: `Lead ${isExport ? 'export' : 'import'}: ${label(lead.good)}`,
      good: lead.good,
      valueUsd,
      value: valueUsd ? `${money(valueUsd)} ${flow}` : `No ${flow} recorded${year ? ` in ${year}` : ''}`,
      year,
      source,
      notes,
      selected: code === selected
    });
  }
  return items.sort((a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1) || a.name.localeCompare(b.name));
}

/**
 * One entry per place on the map (points and oil-field areas; routes are lines,
 * not markers). Places have no common measure, so oil fields come first by
 * their reserves, then the others by country and name. Each keeps the figure
 * and source recorded with it.
 */
export function placeMarkerItems(features, { selected = null, label, countryName } = {}) {
  const items = [];
  for (const f of features || []) {
    const type = f?.geometry?.type;
    const p = f?.properties || {};
    if (!p.id || (type !== 'Point' && type !== 'Polygon' && type !== 'MultiPolygon')) continue;
    const reserves = Number(p.reserves_billion_bbl);
    const numeric = Number.isFinite(reserves) && reserves > 0 ? reserves : null;
    const value = numeric !== null
      ? `${numeric.toLocaleString('en-US')} bn barrels of reserves`
      : (typeof p.capacity === 'string' && p.capacity.trim()) || '';
    const country = p.country ? countryName(p.country) : '';
    items.push({
      id: p.id,
      kind: 'place',
      featureId: p.id,
      name: p.name || p.id,
      detail: [TYPE_LABELS[p.type] || null, p.resource ? label(p.resource) : null, country || null].filter(Boolean).join(' · '),
      country,
      good: p.resource || null,
      reserves: numeric,
      value,
      year: p.source?.year ?? null,
      source: p.source?.name || '',
      notes: [],
      selected: p.id === selected
    });
  }
  return items.sort((a, b) => (b.reserves ?? -1) - (a.reserves ?? -1)
    || a.country.localeCompare(b.country)
    || a.name.localeCompare(b.name));
}

/** Sentence the live region reads when an entry is selected. */
export function announcement(item) {
  if (!item) return '';
  const figure = item.value ? `${item.value}${item.year ? `, ${item.year}` : ''}` : '';
  const parts = [`${item.name} selected`, item.detail, figure, ...item.notes].filter(Boolean);
  return `${parts.join('. ')}. Details are in the panel.`;
}

/**
 * The list in the sidebar. Set by the app: select(item) does what a click on the
 * marker does; color(good) gives the marker colour.
 */
export class MarkerList {
  constructor() {
    this.items = [];
    this.signature = '';
    this.select = null;
    this.color = () => '#94a3b8';
  }

  init({ root = 'marker-list', list = 'marker-list-items', count = 'marker-list-count', hint = 'marker-list-hint', status = 'marker-list-status' } = {}) {
    this.root = document.getElementById(root);
    this.list = document.getElementById(list);
    this.count = document.getElementById(count);
    this.hint = document.getElementById(hint);
    this.status = document.getElementById(status);
    this.list?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-marker-id]');
      if (button) this.activate(button.dataset.markerId);
    });
  }

  /** Show the entries of a view: items from tradeMarkerItems() / placeMarkerItems(), texts for the list. */
  render(items, { noun = 'markers', hint = '', label = 'Markers on the map' } = {}) {
    if (!this.list) return;
    this.items = items;
    const signature = `${label}|${items.map(i => `${i.id}:${i.value}`).join(',')}`;
    if (this.count) this.count.textContent = `${items.length} ${noun}`;
    if (this.hint) this.hint.textContent = hint;
    this.list.setAttribute('aria-label', label);
    if (signature === this.signature) {
      // Same entries: only the selection moved, so the focused button stays where it is
      this.markSelected();
      return;
    }
    this.signature = signature;
    if (this.status) this.status.textContent = '';
    const focusedId = this.list.contains(document.activeElement) ? document.activeElement.dataset.markerId : null;
    const e = escapeHtml;
    this.list.innerHTML = items.length
      ? items.map((item, i) => `
        <li>
          <button type="button" data-marker-id="${e(item.id)}" aria-current="${item.selected ? 'true' : 'false'}"
            class="marker-list-item w-full text-left flex gap-2 px-2 py-1.5 rounded-lg border border-transparent hover:bg-slate-800 hover:border-slate-700 transition cursor-pointer">
            <span class="w-6 shrink-0 text-right tabular-nums text-[10px] text-slate-500 pt-0.5">${i + 1}<span class="sr-only">.</span></span>
            <span class="inline-block w-2.5 h-2.5 mt-1 rounded-full shrink-0" style="background:${e(this.color(item.good))}" aria-hidden="true"></span>
            <span class="min-w-0 flex-1">
              <span class="block text-[11px] font-semibold text-slate-100">${e(item.name)}</span>
              <span class="block text-[10px] text-slate-400">${e(item.detail)}</span>
              ${item.value ? `<span class="block text-[10px] tabular-nums text-slate-200">${e(item.value)}</span>` : ''}
              ${item.year || item.source ? `<span class="block text-[10px] text-slate-500">${e([item.year, item.source].filter(Boolean).join(' · '))}</span>` : ''}
              ${item.notes.map(n => `<span class="block text-[10px] text-slate-300">${e(n)}</span>`).join('')}
            </span>
          </button>
        </li>`).join('')
      : '<li class="px-2 py-1.5 text-[11px] text-slate-500">Nothing on the map in this view.</li>';
    this.markSelected();
    if (focusedId) this.buttonFor(focusedId)?.focus();
  }

  /** Mark the entry of the open marker (e.g. after a click on the map). */
  setSelected(id) {
    this.items.forEach(item => { item.selected = item.id === id; });
    this.markSelected();
  }

  markSelected() {
    this.list?.querySelectorAll('[data-marker-id]').forEach(button => {
      const on = this.items.some(i => i.selected && i.id === button.dataset.markerId);
      button.setAttribute('aria-current', String(on));
      button.classList.toggle('bg-indigo-950/70', on);
      button.classList.toggle('border-indigo-600/60', on);
    });
  }

  buttonFor(id) {
    return [...(this.list?.querySelectorAll('[data-marker-id]') || [])].find(b => b.dataset.markerId === id) || null;
  }

  activate(id) {
    const item = this.items.find(i => i.id === id);
    if (!item) return;
    this.setSelected(id);
    if (this.status) {
      // Clear first, so choosing the same entry again is read again
      this.status.textContent = '';
      setTimeout(() => { this.status.textContent = announcement(item); }, 50);
    }
    this.select?.(item);
  }
}

export const markerList = new MarkerList();
