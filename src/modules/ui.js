/**
 * UI of the map page: sidebar and navbar toggles, search, filters, legend and the basemap dialog.
 */

import { mapController } from './map.js';
import { dataService } from './dataService.js';
import { goods } from './goods.js';
import { escapeHtml } from './html.js';
import { mapState } from './mapState.js';
import { supplyChain } from './supplyChain.js';
import { RAIL_COLOR, ROAD_COLOR } from './colors.js';
import { pageFor, routePageFor } from './pages.js';
import { chainBySlug } from '../lib/featured.js';

/** Goods with places or routes on the map, in catalogue order (filters, resource view, legend). */
export function mappedGoods() {
  const mapped = dataService.getMappedGoods();
  return goods.ids().filter(id => mapped.has(id));
}

const regionNames = typeof Intl !== 'undefined' && Intl.DisplayNames
  ? new Intl.DisplayNames(['en'], { type: 'region' })
  : null;

/** "CL" → "Chile" (falls back to the code). */
export function countryName(code) {
  try {
    return regionNames?.of(code) || code;
  } catch {
    return code;
  }
}

class UIController {
  constructor() {
    this.sidebarOpen = true;
    this.navbarOpen = true;
  }

  init() {
    this.setupSidebarToggle();
    this.setupNavbarToggle();
    this.setupFilters();
    this.setupSearch();
    this.setupMapPerspectiveButtons();
    this.setupApiKeyModal();
  }

  /**
   * The map page (/map) fills exactly the viewport (navbar + map + footer, see
   * body.map-mode), so the page never scrolls and the inspector's header stays visible.
   * It starts in a clean fullscreen state: sidebar and top navbar collapsed.
   */
  enterMap() {
    this.collapseMapChrome();
    document.getElementById('navbar-toggle-btn')?.classList.remove('hidden');
    mapController.invalidateSize();
  }

  /**
   * Collapse sidebar and top navbar so the map opens in a clean fullscreen state.
   */
  collapseMapChrome() {
    const sidebar = document.getElementById('map-sidebar');
    const sidebarToggleBtn = document.getElementById('sidebar-toggle-btn');
    const sidebarToggleIcon = document.getElementById('sidebar-toggle-icon');

    // Collapse left sidebar
    this.sidebarOpen = false;
    if (sidebar) {
      sidebar.classList.add('-ml-80');
    }
    if (sidebarToggleBtn) {
      sidebarToggleBtn.classList.remove('left-[20.5rem]');
      sidebarToggleBtn.classList.add('left-4');
      sidebarToggleBtn.setAttribute('title', 'Show sidebar');
    }
    if (sidebarToggleIcon) {
      sidebarToggleIcon.innerText = '▶';
    }

    // Collapse top navbar
    this.toggleNavbar(false);
  }

  setupSidebarToggle() {
    const sidebar = document.getElementById('map-sidebar');
    const toggleBtn = document.getElementById('sidebar-toggle-btn');
    const toggleIcon = document.getElementById('sidebar-toggle-icon');

    if (!toggleBtn || !sidebar) return;

    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.sidebarOpen = !this.sidebarOpen;

      if (this.sidebarOpen) {
        sidebar.classList.remove('-ml-80');
        toggleBtn.classList.remove('left-4');
        toggleBtn.classList.add('left-[20.5rem]');
        if (toggleIcon) toggleIcon.innerText = '◀';
        toggleBtn.setAttribute('title', 'Hide sidebar');
      } else {
        sidebar.classList.add('-ml-80');
        toggleBtn.classList.remove('left-[20.5rem]');
        toggleBtn.classList.add('left-4');
        if (toggleIcon) toggleIcon.innerText = '▶';
        toggleBtn.setAttribute('title', 'Show sidebar');
      }

      mapController.invalidateSize();
    });
  }

  setupNavbarToggle() {
    const toggleBtn = document.getElementById('navbar-toggle-btn');
    if (!toggleBtn) return;

    toggleBtn.addEventListener('click', () => {
      this.toggleNavbar();
    });
  }

  toggleNavbar(forceOpen = null) {
    const navbar = document.getElementById('top-navbar');
    const toggleBtn = document.getElementById('navbar-toggle-btn');
    const toggleIcon = document.getElementById('navbar-toggle-icon');

    if (forceOpen !== null) {
      this.navbarOpen = forceOpen;
    } else {
      this.navbarOpen = !this.navbarOpen;
    }

    if (this.navbarOpen) {
      // Show Navbar
      navbar?.classList.remove('-translate-y-full', '-mb-16', 'opacity-0', 'pointer-events-none');
      toggleBtn?.classList.remove('top-0');
      toggleBtn?.classList.add('top-16');
      if (toggleIcon) toggleIcon.innerText = '▲';
    } else {
      // Hide Navbar
      navbar?.classList.add('-translate-y-full', '-mb-16', 'opacity-0', 'pointer-events-none');
      toggleBtn?.classList.remove('top-16');
      toggleBtn?.classList.add('top-0');
      if (toggleIcon) toggleIcon.innerText = '▼';
    }

    mapController.invalidateSize();
  }

  setupFilters() {
    // Delegated, so the resource checkboxes rendered from the goods catalogue are covered too
    document.getElementById('map-sidebar')?.addEventListener('change', (e) => {
      const input = e.target.closest('[data-filter-type]');
      if (!input) return;
      dataService.setFilter(input.dataset.filterType, input.dataset.filterKey, input.checked);
      this.refreshMap();
    });
  }

  /** One checkbox per raw good that has places on the map (call once the catalogue is loaded). */
  renderResourceFilters() {
    const list = document.getElementById('resource-filter-list');
    if (!list) return;
    const hidden = dataService.activeFilters.hiddenResources;
    list.innerHTML = mappedGoods().map(id => {
      const color = goods.color(id);
      return `
        <label class="flex items-center space-x-2.5 p-2 rounded-xl bg-slate-800/60 hover:bg-slate-800 cursor-pointer transition border border-slate-700/50">
          <input type="checkbox" ${hidden.has(id) ? '' : 'checked'} data-filter-type="resources" data-filter-key="${escapeHtml(id)}" class="rounded bg-slate-900 border-slate-700 h-4 w-4" style="accent-color:${color}">
          <span class="text-xs font-medium" style="color:${color}">${escapeHtml(goods.icon(id))} ${escapeHtml(goods.label(id))}</span>
        </label>`;
    }).join('');
  }

  setupSearch() {
    const searchInput = document.getElementById('map-search-input');
    if (!searchInput) return;

    let timeout = null;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        dataService.setSearchQuery(e.target.value);
        // Searching means looking beyond the start chain: open the full map
        if (e.target.value.trim() && mapState.get().view === 'chain') mapState.set({ view: 'overview' });
        this.refreshMap();
      }, 250);
    });
  }

  setupMapPerspectiveButtons() {
    const btnGermany = document.getElementById('btn-focus-germany');
    const btnGlobal = document.getElementById('btn-focus-global');

    btnGermany?.addEventListener('click', () => {
      mapController.focusGermany();
    });

    btnGlobal?.addEventListener('click', () => {
      mapController.focusGlobalRoute();
    });

    this.setupViewModeButtons();
  }

  /** View buttons and selects only change the map state; syncMapControls() reflects it in the sidebar. */
  setupViewModeButtons() {
    document.querySelectorAll('[data-map-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        const view = btn.dataset.mapView;
        // "Resource" keeps the last chosen resource, or starts with the first one
        const good = view === 'good' ? (this.lastGood || mappedGoods()[0]) : null;
        // Exports and imports are one view in two directions; the chosen country stays
        mapState.set({ view, good, direction: btn.dataset.mapDirection || null });
      });
    });
    document.getElementById('good-select')?.addEventListener('change', (e) => {
      mapState.set({ view: 'good', good: e.target.value });
    });
    document.getElementById('country-select')?.addEventListener('change', (e) => {
      mapState.set({ country: e.target.value || null });
    });
    document.getElementById('country-corridors')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-corridor]');
      if (!btn) return;
      const corridor = this.shownCorridors?.[Number(btn.dataset.corridor)];
      if (!corridor) return;
      const features = [...corridor.ids].map(id => dataService.getFeatureById(id)).filter(Boolean);
      mapController.highlightChain(corridor.ids);
      mapController.fitFeatures(features);
    });
    document.getElementById('map-view-chip-reset')?.addEventListener('click', () => {
      mapState.set({ view: 'overview', good: null, country: null });
    });
    this.syncMapControls(mapState.get());
  }

  /** Options of the resource and country selects (call once catalogue and data are loaded). */
  renderMapSelects() {
    const goodSelect = document.getElementById('good-select');
    if (goodSelect) {
      goodSelect.innerHTML = mappedGoods()
        .map(id => `<option value="${escapeHtml(id)}">${escapeHtml(goods.icon(id))} ${escapeHtml(goods.label(id))}</option>`)
        .join('');
    }
    const countrySelect = document.getElementById('country-select');
    if (countrySelect) {
      const countries = dataService.getCountries()
        .map(code => ({ code, name: countryName(code) }))
        .sort((a, b) => a.name.localeCompare(b.name));
      countrySelect.innerHTML = '<option value="">All countries</option>' + countries
        .map(({ code, name }) => `<option value="${escapeHtml(code)}">${escapeHtml(name)}</option>`)
        .join('');
    }
    this.syncMapControls(mapState.get());
  }

  /** Bring the sidebar controls in line with the map state (called on every state change). */
  syncMapControls(state) {
    const active = 'px-2.5 py-2 rounded-lg bg-indigo-950/90 text-[11px] font-semibold text-indigo-200 border border-indigo-600/60 transition cursor-pointer';
    const idle = 'px-2.5 py-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 border border-slate-700 transition cursor-pointer';
    document.querySelectorAll('[data-map-view]').forEach(btn => {
      const on = btn.dataset.mapView === state.view && (!btn.dataset.mapDirection || btn.dataset.mapDirection === state.direction);
      btn.className = (btn.dataset.mapView === 'overview' ? 'col-span-2 ' : '') + (on ? active : idle);
      btn.setAttribute('aria-pressed', String(on));
    });

    if (state.good) this.lastGood = state.good;
    document.getElementById('good-select-wrap')?.classList.toggle('hidden', state.view !== 'good');
    const goodSelect = document.getElementById('good-select');
    if (goodSelect && state.good) goodSelect.value = state.good;
    const countrySelect = document.getElementById('country-select');
    if (countrySelect) countrySelect.value = state.country || '';

    // The isolated oil view is global; a country filter doesn't apply there
    const panelCountry = document.getElementById('panel-country');
    if (panelCountry) {
      const off = state.view === 'oil_fields';
      panelCountry.style.opacity = off ? '0.45' : '1';
      panelCountry.style.pointerEvents = off ? 'none' : '';
    }

    this.renderCorridors(state);
    this.renderPageLink(state);

    const hint = document.getElementById('view-mode-hint');
    if (hint) {
      const where = state.country ? ` touching ${countryName(state.country)}` : '';
      hint.textContent = {
        chain: `One curated supply chain: ${chainBySlug(state.chain)?.title || ''}. Pick another above the map, or Overview for every place.`,
        oil_fields: 'Isolated view: major oil deposits (lakes) + crude oil routes and hubs only.',
        good: `All sources, routes and destinations of ${goods.label(state.good)}${where}.`,
        trade: state.direction === 'import'
          ? (state.country
            ? `What ${countryName(state.country)} imports and where it comes from (CEPII BACI). Arcs are trade relations, not transport routes.`
            : 'Each country in the colour of its lead resource import; a gold ring marks a global leader. Click a country for its suppliers.')
          : (state.country
            ? `What ${countryName(state.country)} exports and who buys it (CEPII BACI). Arcs are trade relations, not transport routes.`
            : 'Each country in the colour of its lead resource export; a gold ring marks a global leader. Click a country for its buyers.')
      }[state.view] || (state.country
        ? `All resources in ${countryName(state.country)} and the supply chains that touch it.`
        : 'Overview shows all active resources. Resource focuses on one of them. Oil Fields isolates major global deposits and the crude supply chain.');
    }

    // The resource checkboxes only apply to the overview – dim them otherwise
    const panelResources = document.getElementById('panel-resources');
    if (panelResources) {
      const off = state.view !== 'overview';
      panelResources.style.opacity = off ? '0.45' : '1';
      panelResources.style.pointerEvents = off ? 'none' : '';
    }
  }

  /**
   * Link from the sidebar to the static page of the chosen country or resource
   * (SEO plan 3.2): the page is the citable, shareable version of this view.
   */
  renderPageLink(state) {
    const link = document.getElementById('map-page-link');
    const text = document.getElementById('map-page-link-text');
    if (!link || !text) return;
    const page = state.view === 'oil_fields' ? null : pageFor({ ...state, feature: null }, this.pageIndex);
    link.classList.toggle('hidden', !page);
    link.classList.toggle('flex', Boolean(page));
    if (!page) return;
    link.href = page.path;
    text.textContent = page.type === 'country'
      ? `${countryName(state.country)}: resource trade by country and good`
      : `${goods.label(state.good)}: production, exporters and buyers`;
  }

  /**
   * Corridors of the chosen country (e.g. "Chile → Germany · Lithium"), split into
   * outgoing, incoming and domestic. A click highlights the whole corridor on the map.
   */
  renderCorridors(state) {
    const box = document.getElementById('country-corridors');
    if (!box) return;
    if (!state.country || state.view === 'oil_fields' || state.view === 'trade') {
      box.innerHTML = '';
      this.shownCorridors = [];
      return;
    }
    const { outgoing, incoming, domestic } = supplyChain.corridorsOf(state.country, state.view === 'good' ? state.good : null);
    this.shownCorridors = [...outgoing, ...incoming, ...domestic];
    if (!this.shownCorridors.length) {
      box.innerHTML = '<p class="text-[10px] text-slate-500">No supply corridors recorded for this country yet.</p>';
      return;
    }
    const e = escapeHtml;
    let index = 0;
    const item = (c) => {
      const color = goods.color(c.good);
      const route = c.from === c.to ? `Within ${countryName(c.from)}` : `${countryName(c.from)} → ${countryName(c.to)}`;
      // Trade figures of this corridor on its route page, where it has one (CEPII BACI)
      const page = c.from !== c.to ? routePageFor(c.from, c.to, c.good, this.pageIndex) : null;
      return `
        <li class="flex items-center gap-1">
          <button type="button" data-corridor="${index++}" class="min-w-0 flex-1 flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-[11px] text-slate-200 hover:bg-slate-800 border border-transparent hover:border-slate-700 transition cursor-pointer">
            <span class="inline-block w-3.5 h-[3px] rounded-full shrink-0" style="background:${color}"></span>
            <span class="truncate">${e(route)}</span>
            <span class="ml-auto shrink-0 text-[10px] text-slate-500">${e(goods.label(c.good))}</span>
          </button>
          ${page ? `<a href="${e(page)}" class="shrink-0 px-1.5 py-1.5 rounded-lg text-[11px] text-slate-400 hover:text-white hover:bg-slate-800 border border-transparent hover:border-slate-700 transition" title="Trade figures for ${e(route)} (${e(goods.label(c.good))})" aria-label="Trade figures for ${e(route)}, ${e(goods.label(c.good))}">→</a>` : ''}
        </li>`;
    };
    const group = (title, list) => list.length
      ? `<h4 class="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mt-2 mb-1">${e(title)}</h4><ul>${list.map(item).join('')}</ul>`
      : '';
    box.innerHTML =
      group('Leaving the country', outgoing) +
      group('Arriving in the country', incoming) +
      group('Within the country', domestic);
  }

  /** Collapsible legend on the map: route colours per resource, place types, marker rings. */
  /** Legend of the current view: routes and places, or (export/import view) countries, arcs and routes. */
  renderLegend(state = mapState.get()) {
    const body = document.getElementById('map-legend-body');
    const toggle = document.getElementById('map-legend-toggle');
    if (!body || !toggle) return;
    const e = escapeHtml;
    const heading = (text) => `<h4 class="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1.5">${e(text)}</h4>`;
    const kind = state.view === 'trade' ? `trade-${state.direction || 'export'}` : 'infrastructure';
    if (body.dataset.kind !== kind) {
      body.dataset.kind = kind;
      body.innerHTML = state.view === 'trade' ? this.tradeLegendHtml(state.direction || 'export', heading) : this.infrastructureLegendHtml(heading);
    }
    this.bindLegendToggle(toggle, body);
  }

  /**
   * Export/import view: marker colour = lead good of the country, gold ring = global
   * leader, arcs = trade relations (width by share), solid lines = curated routes.
   * tradeLegend(direction) is set by the app: { goods: [ids, most frequent first], leaderShare, year }.
   */
  tradeLegendHtml(direction, heading) {
    const e = escapeHtml;
    const isExport = direction === 'export';
    const info = this.tradeLegend?.(direction) || { goods: [], leaderShare: 0.15, year: null };
    const dot = (color, ring = '#0b0f19', size = 12) => `<span class="inline-block rounded-full shrink-0" style="width:${size}px;height:${size}px;background:${color};box-shadow:0 0 0 ${ring === '#fbbf24' ? 2.5 : 1.5}px ${ring}"></span>`;
    const row = (symbol, label) => `<li class="flex items-center gap-2"><span class="w-6 flex justify-center shrink-0">${symbol}</span><span>${label}</span></li>`;
    const goodsList = info.goods.map(id => `<li class="flex items-center gap-1.5 min-w-0">${dot(goods.color(id), '#0b0f19', 9)}<span class="truncate">${e(goods.label(id))}</span></li>`).join('');
    const arc = (w, o = 0.85) => `<span class="inline-block w-6 rounded-full" style="height:${w}px;background:#94a3b8;opacity:${o}"></span>`;
    const route = '<span class="inline-block w-6 h-[3px] rounded-full bg-slate-400" style="box-shadow:0 0 0 1.5px #f8fafc"></span>';
    return `
      <div>${heading('Countries')}<ul class="space-y-1.5">
        ${row(dot('#94a3b8'), `Colour: the country's lead ${isExport ? 'export' : 'import'}`)}
        ${row(dot('#94a3b8', '#fbbf24'), `Gold ring: global leader (largest ${isExport ? 'exporter' : 'importer'} or ≥ ${Math.round(info.leaderShare * 100)}% of world ${isExport ? 'exports' : 'imports'})`)}
        ${row(dot('#94a3b8', '#cbd5e1'), `Light ring: net ${isExport ? 'importer' : 'exporter'} of its lead ${isExport ? 'export (imports more than it exports)' : 'import (exports more than it imports)'}`)}
        ${row(dot('#94a3b8', '#0b0f19', 18), 'Selected country')}
      </ul></div>
      ${goodsList ? `<div>${heading(isExport ? 'Lead exports' : 'Lead imports')}<ul class="grid grid-cols-2 gap-x-3 gap-y-1">${goodsList}</ul></div>` : ''}
      <div>${heading('Lines')}<ul class="space-y-1.5">
        ${row(`<span class="flex flex-col gap-0.5">${arc(2)}${arc(6)}</span>`, `Trade relation to a ${isExport ? 'buyer' : 'supplier'}; wider = larger share`)}
        ${row(route, 'Transport route we have mapped (pipelines, sea routes)')}
      </ul></div>
      <p class="text-[10px] text-slate-400 leading-relaxed">Arcs are not transport routes: they join the two countries of a trade. Click a country to see its ${isExport ? 'buyers' : 'suppliers'}. Source: CEPII BACI${info.year ? `, ${info.year}` : ''}.</p>`;
  }

  infrastructureLegendHtml(heading) {
    const e = escapeHtml;
    const line = (color) => `<span class="inline-block w-5 h-[3px] rounded-full shrink-0" style="background:${color}"></span>`;
    const row = (symbol, label) => `<li class="flex items-center gap-2">${symbol}<span>${e(label)}</span></li>`;
    const icon = (emoji) => `<span class="w-5 text-center shrink-0" aria-hidden="true">${e(emoji)}</span>`;

    // Pipelines in the colour of the resource, sea routes may have their own colour, rail and road have one colour each
    const raw = mappedGoods();
    const routes = raw.map(id => row(line(goods.color(id)), `${goods.label(id)}`));
    const shippingColors = new Map();
    for (const id of raw) {
      const color = goods.routeColor(id, 'shipping_route');
      if (color !== goods.color(id)) shippingColors.set(color, [...(shippingColors.get(color) || []), goods.label(id)]);
    }
    for (const [color, labels] of shippingColors) routes.push(row(line(color), `Sea route (${labels.join(', ')})`));
    routes.push(row(line(RAIL_COLOR), 'Rail corridor'));
    routes.push(row(line(ROAD_COLOR), 'Road corridor'));

    const places = [
      row(icon('⛏️'), 'Extraction site'),
      row(icon('🌬️'), 'Power plant'),
      row(`<span class="w-5 h-3 rounded-sm shrink-0 border" style="background:rgba(245,158,11,0.3); border-color:#f59e0b"></span>`, 'Oil field (shape is illustrative)'),
      row(icon('⚓'), 'Port or import terminal'),
      ...raw.map(id => row(icon(goods.processingIcon(id)), `Processing: ${goods.label(id)}`)),
      row(icon('🏬'), 'Storage'),
      row(icon('🧭'), 'Shipping approach')
    ];

    return `
      <div>${heading('Routes')}<ul class="space-y-1">${routes.join('')}</ul></div>
      <div>${heading('Places')}<ul class="space-y-1">${places.join('')}</ul></div>
      <p class="text-[10px] text-slate-400 leading-relaxed">The ring around a place shows the colours of the routes connected to it. Click a place or route to see its whole supply chain.</p>`;
  }

  bindLegendToggle(toggle, body) {
    if (!toggle.dataset.bound) {
      toggle.dataset.bound = 'true';
      toggle.addEventListener('click', () => {
        const open = toggle.getAttribute('aria-expanded') !== 'true';
        toggle.setAttribute('aria-expanded', String(open));
        body.classList.toggle('hidden', !open);
        // Collapsed it is a small pill (keeps the map free on phones), open it gets its reading width
        const legend = document.getElementById('map-legend');
        legend?.classList.toggle('w-60', open);
        legend?.classList.toggle('w-auto', !open);
        // On phones the open legend is wide enough to reach the centred "Top menu" tab: move it below
        legend?.classList.toggle('top-12', open);
        legend?.classList.toggle('sm:top-4', open);
        legend?.classList.toggle('top-4', !open);
        const iconEl = document.getElementById('map-legend-icon');
        if (iconEl) iconEl.textContent = open ? '▴' : '▾';
      });
    }
  }

  /** Chip on the map naming the active resource / country filter, with a reset button. */
  updateViewChip(state, visibleCount) {
    const chip = document.getElementById('map-view-chip');
    const text = document.getElementById('map-view-chip-text');
    if (!chip || !text) return;
    const parts = [];
    if (state.view === 'trade') parts.push(state.direction === 'import' ? '📥 Imports' : '📤 Exports');
    if (state.view === 'good' || (state.view === 'trade' && state.good)) parts.push(`${goods.icon(state.good)} ${goods.label(state.good)}`);
    if (state.country) parts.push(countryName(state.country));
    const show = parts.length > 0;
    chip.classList.toggle('hidden', !show);
    chip.classList.toggle('flex', show);
    if (!show) return;
    text.textContent = visibleCount > 0 || state.view === 'trade'
      ? parts.join(' · ')
      : `${parts.join(' · ')}: nothing recorded yet`;
  }

  setupApiKeyModal() {
    const modal = document.getElementById('apikey-modal');
    const openBtn = document.getElementById('open-apikey-modal-btn');
    const closeBtn = document.getElementById('close-apikey-btn');
    const cancelBtn = document.getElementById('cancel-apikey-btn');
    const saveBtn = document.getElementById('save-apikey-btn');
    const keyField = document.getElementById('carto-key-field');
    const keyInput = document.getElementById('carto-key-input');
    const activeSourceLabel = document.getElementById('active-tile-source');

    const providerRadios = document.querySelectorAll('input[name="tile-provider"]');

    // Prepopulate current values (prefer default key if present)
    const currentKey = mapController.cartoApiKey || '';
    const currentProvider = mapController.currentProvider;

    if (keyInput) keyInput.value = currentKey;

    providerRadios.forEach(radio => {
      if (radio.value === currentProvider) {
        radio.checked = true;
      }
      radio.addEventListener('change', () => {
        if (radio.value === 'carto') {
          keyField?.classList.remove('hidden');
        } else {
          keyField?.classList.add('hidden');
        }
      });
    });

    if (currentProvider === 'carto') {
      keyField?.classList.remove('hidden');
    }

    const updateLabel = (provider) => {
      if (!activeSourceLabel) return;
      if (provider === 'carto') {
        activeSourceLabel.innerText = 'Karte: CARTO Dark Matter (Aktiv)';
      } else {
        activeSourceLabel.innerText = 'Karte: Esri Dark (ohne Watermark)';
      }
    };
    updateLabel(currentProvider);

    const openModal = () => {
      modal?.classList.remove('hidden');
    };
    const closeModal = () => {
      modal?.classList.add('hidden');
    };

    openBtn?.addEventListener('click', openModal);
    closeBtn?.addEventListener('click', closeModal);
    cancelBtn?.addEventListener('click', closeModal);

    modal?.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    saveBtn?.addEventListener('click', () => {
      const selectedRadio = document.querySelector('input[name="tile-provider"]:checked');
      const provider = selectedRadio ? selectedRadio.value : 'esri';
      const key = keyInput ? keyInput.value.trim() : '';

      mapController.setTileProvider(provider, key);
      updateLabel(provider);
      closeModal();
    });
  }

  /**
   * Ids of the places and routes of a curated chain (featured.js), from its sources
   * to the place it ends at. Empty if the chain or its end is unknown.
   */
  chainIds(slug) {
    this.chainCache ??= new Map();
    if (this.chainCache.has(slug)) return this.chainCache.get(slug);
    const entry = chainBySlug(slug);
    // Only cached once the data is loaded (before that the end place is unknown)
    if (!entry || !dataService.getFeatureById(entry.id)) return new Set();
    const ids = supplyChain.getChain(entry.id)?.ids || new Set();
    this.chainCache.set(slug, ids);
    return ids;
  }

  /** Features the current map state + sidebar filters show. */
  visibleFeatures(state = mapState.get()) {
    // The export view shows countries and arcs (tradeView.js), no infrastructure
    if (state.view === 'trade') return [];
    // One curated chain and nothing else (the layer toggles belong to the full map)
    if (state.view === 'chain') {
      const ids = this.chainIds(state.chain);
      return dataService.getAllFeatures().filter(f => ids.has(f.properties?.id));
    }
    const scopeIds = state.country ? supplyChain.countryScope(state.country) : null;
    return dataService.getFilteredFeatures({ view: state.view, good: state.good, scopeIds });
  }

  refreshMap() {
    const state = mapState.get();
    const filtered = this.visibleFeatures(state);
    mapController.renderFeatures(filtered);
    this.updateViewChip(state, filtered.length);

    const counter = document.getElementById('active-elements-count');
    if (counter) {
      counter.innerText = `${filtered.length} active`;
    }
  }
}

export const uiController = new UIController();
