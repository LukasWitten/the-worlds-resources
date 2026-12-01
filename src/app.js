/**
 * Entry point of the map page (/map). The map state lives in the URL hash
 * (#map/<feature-id>?view=…), so shared links and old /#map links keep working.
 */

import { mapController } from './modules/map.js';
import { uiController, mappedGoods, countryName } from './modules/ui.js';
import { inspector } from './modules/inspector.js';
import { dataService } from './modules/dataService.js';
import { goods } from './modules/goods.js';
import { mapState } from './modules/mapState.js';
import { supplyChain } from './modules/supplyChain.js';
import { DATASETS, GOODS_PATH } from './modules/datasets.js';
import { loadPageIndex } from './modules/pages.js';
import { tradeView, usd } from './modules/tradeView.js';
import { markerList, tradeMarkerItems, placeMarkerItems, TRADE_SOURCES } from './modules/markerList.js';
import { storyPlayer } from './modules/storyPlayer.js';
import { projectScene, snapshotScene, sceneBounds } from './modules/storyScene.js';
import { mapStory, storyPagePath } from './modules/storyList.js';
import { chainScene } from './modules/chainStory.js';
import { SUPPLY_CHAINS } from './lib/featured.js';
import { getEdgeColor } from './modules/colors.js';
import { projectFromFeatures } from './modules/editor/fromWebsite.js';
import { EDITOR_IMPORT_KEY } from './modules/editor/project.js';

async function bootstrap() {
  console.log('[App] Initializing "The World\'s Resources" WebApp...');

  // 1. Initialize UI Controls & Inspector
  uiController.init();
  inspector.init('inspector-drawer');

  // 2. Initialize the map and open it in its clean fullscreen state
  mapController.init('map-canvas');
  uiController.enterMap();

  // 3. Load the goods catalogue and all datasets (absolute paths from the site root)
  //    and the list of static pages, so sidebar and inspector can link to them (null if it fails)
  //    plus the small trade files of the export view (meta, top goods per country)
  const [pageIndex] = await Promise.all([
    loadPageIndex(),
    goods.load(GOODS_PATH),
    ...DATASETS.map(({ id, path }) => dataService.loadDataset(id, path)),
    tradeView.load().catch(err => console.warn('[App] Trade data not available:', err))
  ]);
  uiController.pageIndex = pageIndex;
  inspector.pageIndex = pageIndex;
  tradeView.pageIndex = pageIndex;
  tradeView.map = mapController;
  tradeView.inspector = inspector;
  tradeView.setState = (patch) => mapState.set(patch);
  // Legend of the export/import view: lead goods on the map, most frequent first
  uiController.tradeLegend = (direction) => {
    const count = new Map();
    for (const top of Object.values(tradeView.world)) {
      const good = top[direction]?.[0]?.good;
      if (good) count.set(good, (count.get(good) || 0) + 1);
    }
    return {
      goods: [...count].sort((a, b) => b[1] - a[1]).map(([g]) => g),
      leaderShare: tradeView.meta?.selection?.leaderGlobalShare ?? 0.15,
      year: tradeView.meta?.year ?? null
    };
  };
  mapController.onCountryClick = (code) => mapState.set({ country: code, good: null });
  mapController.rightInset = inspectorInset;
  mapController.bottomInset = sheetInset;
  inspector.onVisibilityChange = () => { if (!sheetInset()) mapController.setLoose(false); };
  // Phones: the map keeps what it shows in the part above the bottom sheet
  inspector.onSheetChange = () => setTimeout(() => {
    if (mapState.get().view === 'trade') tradeView.refocus();
  }, 320);

  // Presentation mode (C1): curated stories from their project files
  storyPlayer.map = mapController;
  storyPlayer.addLoader(loadProjectStory);
  storyPlayer.addLoader((id) => (id === TRADE_STORY ? tradeView.storyScene(mapState.get()) : null));
  storyPlayer.addLoader(loadChainStory);
  storyPlayer.onStepChange = (step) => {
    const state = mapState.get();
    if (state.story === storyPlayer.storyId && state.step !== step) mapState.set({ step }, { history: 'replace' });
  };
  storyPlayer.onClose = () => mapState.set({ story: null, step: null });

  // "Open in editor" (C2.5): a chain from the inspector, or the places and routes of the view
  inspector.onEditChain = (features, feature) => openInEditor(features, feature?.properties?.name ? `Supply chain: ${feature.properties.name}` : 'Supply chain');
  document.getElementById('edit-view-btn')?.addEventListener('click', () => {
    const state = mapState.get();
    if (state.view === 'trade') {
      const status = document.getElementById('export-view-status');
      if (status) status.textContent = 'The export and import view can not be opened in the editor yet. Choose a resource or the overview.';
      return;
    }
    const title = document.getElementById('map-view-chip-text')?.textContent?.trim() || 'Resource map';
    openInEditor(uiController.visibleFeatures(state), title);
  });

  // Image export of the current view (sidebar, "Save view as image")
  document.querySelectorAll('[data-export-view]').forEach(btn => {
    btn.addEventListener('click', () => exportView(btn.dataset.exportView));
  });

  // Accessible list of the markers (sidebar "List view"): selecting an entry does what a click on the marker does
  markerList.init();
  markerList.color = (good) => (good ? goods.color(good) : '#94a3b8');
  markerList.select = (item) => {
    if (item.kind === 'country') mapState.set({ country: item.code, good: null });
    else mapState.set({ feature: item.featureId });
  };
  uiController.onRefresh = renderMarkerList;

  // 4. Initial Render
  mapState.normalize = normalizeMapState;
  mapState.subscribe(onMapStateChange);
  uiController.renderResourceFilters();
  uiController.renderMapSelects();
  uiController.renderLegend();
  uiController.refreshMap();

  // 5. Highlight the supply chain of the open feature and keep it in the map state (and URL)
  inspector.onFeatureChange = (feature) => {
    mapController.highlightChain(feature ? inspector.currentChain?.ids : null, feature?.properties?.id);
    mapState.set({ feature: feature?.properties?.id || null }, { history: 'replace' });
  };

  inspector.onShowChain = (features) => {
    // On phones the bottom sheet goes back to half height, so the chain is visible above it
    if (window.innerWidth < 640 && inspector.sheetExpanded) inspector.setSheetExpanded(false);
    // Fullscreen reader: go back to the sidebar first and wait for its width
    const wasFullscreen = inspector.isFullscreen;
    if (wasFullscreen) inspector.toggleFullscreen();
    setTimeout(() => {
      mapController.invalidateSize();
      mapController.fitFeatures(features, inspectorInset());
    }, wasFullscreen ? 400 : 0);
  };

  // 6. Handle deep links: #map, #map/<feature-id>?view=…
  route(window.location.hash);
  window.addEventListener('hashchange', () => route(window.location.hash));
  // Back/forward between entries created by mapState (pushState)
  window.addEventListener('popstate', () => route(window.location.hash));

  console.log('[App] All datasets loaded and rendered successfully.');
}

const MAP_VIEWS = ['overview', 'oil_fields', 'good', 'trade'];

/**
 * Take over the map state from the URL; onMapStateChange() then updates map,
 * sidebar and inspector. A plain /map (no hash) is the default overview.
 */
function route(hash) {
  mapState.applyHash(hash.startsWith('#map') ? hash : '#map');
}

/** Drop what the loaded data doesn't know (unknown view, good, country or feature). */
function normalizeMapState(state) {
  const next = { ...state };
  if (!MAP_VIEWS.includes(next.view)) next.view = 'overview';
  if (next.view === 'trade' && !tradeView.meta) next.view = 'overview';
  if (next.view === 'good' && !mappedGoods().includes(next.good)) next.view = 'overview';

  if (next.view === 'trade') {
    // Export view (A2) and import view (A3)
    if (next.direction !== 'import') next.direction = 'export';
    if (!tradeView.hasGood(next.good)) next.good = null;
    if (!tradeView.isCountry(next.country)) next.country = null;
    if (!next.country) next.good = null;
    next.feature = null;
  } else {
    if (next.view !== 'good') next.good = null;
    if (next.country && (next.view === 'oil_fields' || !dataService.getCountries().includes(next.country))) {
      next.country = null;
    }
    next.direction = null;
  }
  // Reserved for the product view
  next.depth = null;
  next.year = null;
  // Story playback (C1): a known story, from step 1; it takes over the map, so no place is open
  if (next.story && !isKnownStory(next.story, next)) next.story = null;
  if (next.story) {
    next.step = Number.isInteger(next.step) && next.step >= 1 ? next.step : 1;
    next.feature = null;
  } else {
    next.step = null;
  }
  if (next.feature && !dataService.getFeatureById(next.feature)) next.feature = null;
  return next;
}

/** Single place where a change of the map state reaches map, sidebar and inspector. */
function onMapStateChange(state, changed) {
  const filterChanged = changed.some(key => key === 'view' || key === 'good' || key === 'country' || key === 'direction');

  // Story playback: open, step or close; choosing another view ends the story
  if (changed.includes('story')) {
    if (state.story) {
      // Silent: closing the export panel would otherwise end the view it belongs to
      inspector.hide({ notify: false });
      mapController.highlightChain(null);
      storyPlayer.open(state.story, state.step).then(ok => {
        if (!ok && mapState.get().story === state.story) mapState.set({ story: null, step: null }, { history: 'replace' });
      });
    } else {
      storyPlayer.close({ notify: false });
      // Back to the view the story was started from (the export/import panel was hidden)
      if (state.view === 'trade' && state.country) tradeView.render(state);
    }
  } else if (state.story && filterChanged) {
    mapState.set({ story: null, step: null }, { history: 'replace' });
  } else if (state.story && changed.includes('step') && storyPlayer.isOpen && state.step !== storyPlayer.index + 1) {
    storyPlayer.goTo(state.step - 1);
  }

  // Export view: markers, arcs and country panel come from tradeView; it also clears them when left
  if (filterChanged) tradeView.render(state);

  if (filterChanged) {
    uiController.syncMapControls(state);
    uiController.renderLegend(state);
    uiController.refreshMap();
    // An open place that the new view doesn't show is closed
    if (state.feature && !uiController.visibleFeatures(state).some(f => f.properties.id === state.feature)) {
      mapState.set({ feature: null }, { history: 'replace' });
      focusView(mapState.get());
      return;
    }
  }

  if (changed.includes('feature') && state.view !== 'trade') markerList.setSelected(state.feature);
  if (changed.includes('feature')) {
    const openId = inspector.isOpen ? inspector.currentFeature?.properties?.id : null;
    if (state.feature && state.feature !== openId) {
      // Opened from a link (not from a click on the map): show it and fly there
      inspector.show(dataService.getFeatureById(state.feature));
      focusOpenFeature();
    } else if (!state.feature && inspector.isOpen) {
      inspector.hide();
    }
  }

  if (filterChanged && !state.feature && state.view !== 'trade') focusView(state);
  if (filterChanged && state.view === 'trade' && !state.country && changed.includes('view')) mapController.focusWorld();
}

/** Entries of the sidebar list for the current view: the country markers, or the places on the map. */
function renderMarkerList(state, features) {
  if (state.view === 'trade') {
    const direction = state.direction || 'export';
    const meta = tradeView.meta;
    const items = tradeMarkerItems(tradeView.world, {
      direction,
      year: meta?.year ?? null,
      rankingYears: meta?.rankingYears || [],
      source: TRADE_SOURCES[meta?.provenance?.sourceId] || 'CEPII BACI',
      selected: state.country,
      anchor: (c) => tradeView.anchor(c),
      name: (c) => tradeView.name(c),
      label: (g) => goods.label(g),
      money: usd
    });
    const isExport = direction === 'export';
    markerList.render(items, {
      noun: 'countries',
      label: `Countries by value of their lead ${isExport ? 'export' : 'import'}`,
      hint: `Each country with the value of its lead resource ${isExport ? 'export' : 'import'}, largest first. Select one to show its ${isExport ? 'buyers' : 'suppliers'}.`
    });
    return;
  }
  const items = placeMarkerItems(features, { selected: state.feature, label: (g) => goods.label(g), countryName });
  markerList.render(items, {
    noun: 'places',
    label: 'Places on the map',
    hint: `Places on the map${items.some(i => i.reserves) ? ', oil fields by their reserves first, then' : ''} by country. Select one to open its details and supply chain.`
  });
}

/** Story id of the export/import view's auto-story (needs view=trade and a country). */
const TRADE_STORY = 'trade';
/** Story ids of the curated supply chains: chain-<slug of /supply-chains/<slug>>. */
const chainOf = (id) => (id?.startsWith('chain-') ? SUPPLY_CHAINS.find(c => `chain-${c.slug}` === id) : null);

/** Stories the map can play: curated project files (storyList.js), the trade view's auto-story, supply chains. */
function isKnownStory(id, state) {
  if (id === TRADE_STORY) return state.view === 'trade' && Boolean(state.country);
  if (chainOf(id)) return Boolean(dataService.getFeatureById(chainOf(id).id));
  return Boolean(mapStory(id));
}

/** Scene of a curated supply chain, told from its sources to the place it ends at. */
function loadChainStory(storyId) {
  const entry = chainOf(storyId);
  if (!entry) return null;
  const scene = chainScene(supplyChain.getChain(entry.id), {
    title: entry.title,
    colorOf: (f) => (f.geometry?.type === 'Point' ? goods.color(f.properties.resource) : getEdgeColor(f))
  });
  if (scene) scene.pageHref = () => `/supply-chains/${entry.slug}`;
  return scene;
}

/** Scene of a curated story: its project file, coloured from the goods catalogue. */
async function loadProjectStory(storyId) {
  const entry = mapStory(storyId);
  if (!entry) return null;
  const res = await fetch(entry.path);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const scene = projectScene(await res.json(), (good) => goods.color(good));
  scene.pageHref = (step) => `${storyPagePath(entry.id, entry.lang)}#step-${step}`;
  return scene;
}

/**
 * The current view as a one-picture scene: the trade view's countries and arcs, or the
 * visible places, routes and oil fields; names only where a chain or a country is chosen.
 */
function viewScene() {
  const state = mapState.get();
  const elements = new Map();
  const map = mapController.map;
  const b = map.getBounds();
  const camera = { bounds: [[b.getWest(), Math.max(-80, b.getSouth())], [b.getEast(), Math.min(80, b.getNorth())]] };
  const title = document.getElementById('map-view-chip-text')?.textContent?.trim() || 'Resource map';
  if (state.view === 'trade') {
    for (const f of mapController.tradeData?.features || []) {
      const p = f.properties;
      if (p.kind === 'country') {
        const named = state.country && !p._dim;
        elements.set(p.id, { kind: 'node', coords: f.geometry.coordinates, color: p._color, name: named ? tradeView.name(p.code) : '', hub: p.code === state.country, dim: Boolean(p._dim) });
      } else {
        elements.set(`${p.id}#${elements.size}`, { kind: 'line', coords: f.geometry.coordinates, color: p._color, width: p._width || 3 });
      }
    }
    // The picture of the data, not of wherever the camera happens to be: the country with its arcs, or the world
    const shown = [...elements.values()].filter(el => el.kind === 'line' || el.hub);
    const tradeCamera = shown.length
      ? { bounds: sceneBounds({ elements: new Map(shown.map((el, i) => [i, el])) }) }
      : { bounds: [[-170, -58], [180, 75]] };
    return snapshotScene({ elements, camera: tradeCamera, title, text: state.country ? `Trade relations, not transport routes. Values ${tradeView.meta?.year}.` : '', credits: `Data: CEPII BACI ${tradeView.meta?.year || ''}`.trim() });
  }
  const chain = mapController.highlight?.ids;
  for (const f of uiController.visibleFeatures(state)) {
    const p = f.properties || {};
    const g = f.geometry;
    if (!g) continue;
    const name = chain?.has(p.id) ? p.name : '';
    if (g.type === 'Point') {
      elements.set(p.id, { kind: 'node', coords: g.coordinates, color: goods.color(p.resource), name });
    } else if (g.type === 'Polygon') {
      elements.set(p.id, { kind: 'area', coords: g.coordinates, color: '#f59e0b', name });
    } else if (g.type === 'LineString' || g.type === 'MultiLineString') {
      const parts = g.type === 'MultiLineString' ? g.coordinates : [g.coordinates];
      parts.forEach((coords, i) => elements.set(i ? `${p.id}~${i}` : p.id, { kind: 'line', coords, color: getEdgeColor(f), width: 3 }));
    }
  }
  return snapshotScene({ elements, camera, title, credits: 'Data: operators and agencies, see theworldsresources.org/sources' });
}

async function exportView(format) {
  const status = document.getElementById('export-view-status');
  if (status) status.textContent = 'Drawing the image …';
  try {
    const { exportStory, saveBlob } = await import('./modules/storyExport.js');
    const file = await exportStory(viewScene(), { steps: [0], format, kicker: "The World's Resources" });
    saveBlob(file);
    if (status) status.textContent = `Saved ${file.filename}`;
  } catch (err) {
    console.warn('[App] Image export failed', err);
    if (status) status.textContent = 'The image could not be drawn.';
  }
}

/** Hand website features to the editor (as a project in this browser) and open it. */
function openInEditor(features, title) {
  const project = projectFromFeatures(features, { byId: (id) => dataService.getFeatureById(id), title });
  try {
    localStorage.setItem(EDITOR_IMPORT_KEY, JSON.stringify(project));
  } catch {
    return;
  }
  window.location.href = '/editor#import';
}

/** Wait until the map has its final size after a section switch, then fly to the open feature. */
function focusOpenFeature() {
  const feature = inspector.isOpen ? inspector.currentFeature : null;
  if (!feature) return;
  // On wider screens the inspector covers the right side of the map.
  setTimeout(() => mapController.focusFeature(feature, inspectorInset()), 400);
}

/** Camera for a new view: oil fields → world view; one resource or country → fit its features. */
function focusView(state) {
  if (state.view === 'oil_fields') {
    mapController.focusOilFields();
  } else if (state.view === 'good' || state.country) {
    setTimeout(() => mapController.fitFeatures(uiController.visibleFeatures(state), inspectorInset()), 50);
  }
}

/** Width in px the open inspector covers on the right side of the map (0 on phones). */
function inspectorInset() {
  const drawer = document.getElementById('inspector-drawer');
  if (!inspector.isOpen || !drawer || window.innerWidth < 640) return 0;
  return drawer.offsetWidth < window.innerWidth ? drawer.offsetWidth : 0;
}

/** Height in px the bottom sheet covers at the bottom of the map (phones only). */
function sheetInset() {
  const drawer = document.getElementById('inspector-drawer');
  if (!inspector.isOpen || !drawer || window.innerWidth >= 640 || inspector.isFullscreen) return 0;
  // The sheet's height animates: take the height it is going to have (main.css)
  const map = document.getElementById('map-canvas');
  return Math.round((map?.clientHeight || drawer.offsetHeight) * (inspector.sheetExpanded ? 0.92 : 0.55));
}

// Bootstrap once DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
