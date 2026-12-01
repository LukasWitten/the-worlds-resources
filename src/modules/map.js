/**
 * Map module: MapLibre GL map of the map page (A2a, docs/a2a-maplibre-plan.md).
 *
 *  - Basemap: the same raster tiles as before (src/modules/basemap.js).
 *  - Routes and oil fields: WebGL layers from one GeoJSON source. Each route
 *    type has its own dash pattern; the dashes flow along the route, computed
 *    from the time (W7: no CSS animation decides what the map shows). A wider,
 *    blurred line underneath gives the glow.
 *  - Places: HTML markers with the same look as before (emoji, pulse,
 *    multi-colour border from the connected routes). Symbol layers follow
 *    when the export view brings hundreds of markers.
 *  - Supply-chain highlight: feature-state on the layers, CSS classes on the markers.
 *
 * Zoom levels are one lower than in the former Leaflet map (MapLibre uses 512 px tiles).
 */

import maplibregl from './maplibre.js';
import { inspector } from './inspector.js';
import { escapeHtml } from './html.js';
import { getEdgeColor, routeColorOrder } from './colors.js';
import { goods, withAlpha } from './goods.js';
import { basemap } from './basemap.js';
import { ROUTE_STYLES, ROUTE_TYPES, shiftedDash, dashPhase, featureBounds } from './mapStyle.js';

export { DEFAULT_CARTO_API_KEY } from './basemap.js';

const GERMANY = { center: [10.4515, 51.1657], zoom: 5 };
const SOURCE = 'features';
const TRADE = 'trade';
const STORY = 'story';
const DIM = ['boolean', ['feature-state', 'dim'], false];
const IN_CHAIN = ['boolean', ['feature-state', 'inChain'], false];
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;


class MapController {
  constructor() {
    this.map = null;
    this.markers = new Map(); // id → { marker, element }
    this.activeFeatures = [];
    this.highlight = null; // { ids: Set<string>, selectedId } while a supply chain is shown
    this.ready = null;
    this.popup = null;
  }

  // Basemap settings live in basemap.js; the basemap dialog (ui.js) reads them here
  get cartoApiKey() { return basemap.cartoApiKey; }
  get currentProvider() { return basemap.currentProvider; }

  init(containerId) {
    if (this.map) return;

    this.map = new maplibregl.Map({
      container: containerId,
      style: this.style(),
      center: GERMANY.center,
      zoom: GERMANY.zoom,
      minZoom: 0,
      maxZoom: basemap.maxZoom() - 1,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      renderWorldCopies: true
    });
    this.map.touchZoomRotate.disableRotation();
    // Dev server only: the map instance for debugging in the browser console
    if (import.meta.env.DEV) window.__twrMap = this.map;

    // Zoom control: bottom right; on phones top right (below the legend pill, see main.css),
    // because Safari's floating bottom toolbar on iOS covers the bottom of the page.
    const phone = window.matchMedia('(max-width: 639px)').matches;
    this.map.addControl(new maplibregl.NavigationControl({ showCompass: false }), phone ? 'top-right' : 'bottom-right');
    // The attribution is plain HTML in map.astro (#map-attribution): visible with the first
    // paint instead of after MapLibre has loaded; only its text follows the provider
    this.updateAttribution();

    this.popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: 'glass-popup', maxWidth: '280px', offset: 14 });

    this.ready = new Promise(resolve => this.map.once('load', resolve)).then(() => {
      this.addLayers();
      this.bindLayerEvents();
      this.startFlow();
    });

    // Close inspector when clicking on empty map space
    this.map.on('click', (e) => {
      if (this.hitFeature(e.point)) return;
      inspector.hide();
      this.highlightChain(null);
    });

    // Tooltips never outlive a camera move (touch devices have no mouseleave)
    this.map.on('movestart', () => this.popup.remove());

    basemap.onChange(() => this.updateBasemap());
  }

  /** Style with only the raster basemap; data layers are added on load. */
  style() {
    return {
      version: 8,
      sources: {
        basemap: { type: 'raster', tiles: basemap.tiles(), tileSize: 256, maxzoom: basemap.maxZoom() }
      },
      layers: [
        { id: 'background', type: 'background', paint: { 'background-color': '#070a12' } },
        { id: 'basemap', type: 'raster', source: 'basemap' }
      ]
    };
  }

  /** Switch the basemap tiles without touching the data layers (basemap dialog). */
  updateBasemap() {
    if (!this.map) return;
    const apply = () => {
      this.map.removeLayer('basemap');
      this.map.removeSource('basemap');
      this.map.addSource('basemap', { type: 'raster', tiles: basemap.tiles(), tileSize: 256, maxzoom: basemap.maxZoom() });
      this.map.addLayer({ id: 'basemap', type: 'raster', source: 'basemap' }, 'oil-fields-fill');
      this.map.setMaxZoom(basemap.maxZoom() - 1);
    };
    this.updateAttribution();
    this.ready.then(apply);
  }

  updateAttribution() {
    const el = document.getElementById('map-attribution');
    if (el) el.innerHTML = basemap.attributionHtml();
  }

  setTileProvider(provider, apiKey = '') {
    basemap.setProvider(provider, apiKey);
  }

  addLayers() {
    const map = this.map;
    map.addSource(SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, promoteId: 'id' });

    // Oil fields ("lakes"): fill scales slightly with reserves
    map.addLayer({
      id: 'oil-fields-fill', type: 'fill', source: SOURCE, filter: ['==', ['geometry-type'], 'Polygon'],
      paint: { 'fill-color': '#f59e0b', 'fill-opacity': ['case', DIM, 0.05, ['get', '_fill']], 'fill-opacity-transition': { duration: 350 } }
    });
    map.addLayer({
      id: 'oil-fields-line', type: 'line', source: SOURCE, filter: ['==', ['geometry-type'], 'Polygon'],
      paint: { 'line-color': '#f59e0b', 'line-width': 1.5, 'line-opacity': ['case', DIM, 0.12, 0.85] }
    });

    const isLine = ['==', ['geometry-type'], 'LineString'];
    // Glow under every route, in the route's colour
    map.addLayer({
      id: 'routes-glow', type: 'line', source: SOURCE, filter: isLine,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['get', '_color'],
        'line-width': ['+', ['get', '_width'], ['case', IN_CHAIN, 6, 4]],
        'line-blur': 4,
        'line-opacity': ['case', DIM, 0, 0.35],
        'line-opacity-transition': { duration: 350 }
      }
    });
    // One dashed layer per route type (each has its own dash pattern and speed)
    for (const type of ROUTE_TYPES) {
      map.addLayer({
        id: `routes-${type}`, type: 'line', source: SOURCE, filter: ['all', isLine, ['==', ['get', 'type'], type]],
        layout: { 'line-cap': 'butt', 'line-join': 'round' },
        paint: {
          'line-color': ['get', '_color'],
          'line-width': ['case', IN_CHAIN, 5, ROUTE_STYLES[type].width],
          'line-opacity': ['case', DIM, 0.12, 0.9],
          'line-opacity-transition': { duration: 350 },
          'line-dasharray': ROUTE_STYLES[type].dash
        }
      });
    }
    // Invisible, wide lines that catch the mouse on thin routes
    map.addLayer({
      id: 'routes-hit', type: 'line', source: SOURCE, filter: isLine,
      paint: { 'line-color': '#000', 'line-width': 14, 'line-opacity': 0 }
    });

    // Export/import view (tradeView.js): arcs between countries and one marker per country
    map.addSource(TRADE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    const isArc = ['==', ['get', 'kind'], 'arc'];
    const isCountry = ['==', ['get', 'kind'], 'country'];
    map.addLayer({
      id: 'trade-arcs-glow', type: 'line', source: TRADE, filter: isArc,
      layout: { 'line-cap': 'round' },
      paint: { 'line-color': ['get', '_color'], 'line-width': ['+', ['get', '_width'], 5], 'line-blur': 4, 'line-opacity': ['*', 0.35, ['coalesce', ['get', '_opacity'], 0.85]] }
    });
    map.addLayer({
      id: 'trade-arcs', type: 'line', source: TRADE, filter: isArc,
      layout: { 'line-cap': 'round' },
      paint: { 'line-color': ['get', '_color'], 'line-width': ['get', '_width'], 'line-opacity': ['coalesce', ['get', '_opacity'], 0.85] }
    });
    // Curated transport routes of the selected country's partners: a solid line with a light casing
    const isRoute = ['==', ['get', 'kind'], 'route'];
    map.addLayer({
      id: 'trade-routes-casing', type: 'line', source: TRADE, filter: isRoute,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#f8fafc', 'line-width': 5.5, 'line-opacity': 0.9 }
    });
    map.addLayer({
      id: 'trade-routes', type: 'line', source: TRADE, filter: isRoute,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': ['get', '_color'], 'line-width': 3 }
    });
    map.addLayer({
      id: 'trade-arcs-hit', type: 'line', source: TRADE, filter: ['any', isArc, isRoute],
      paint: { 'line-color': '#000', 'line-width': ['+', ['coalesce', ['get', '_width'], 4], 10], 'line-opacity': 0 }
    });
    map.addLayer({
      id: 'trade-countries', type: 'circle', source: TRADE, filter: isCountry,
      paint: {
        'circle-radius': ['get', '_radius'],
        'circle-color': ['get', '_color'],
        'circle-stroke-color': ['get', '_ring'],
        'circle-stroke-width': ['get', '_ringWidth'],
        'circle-opacity': ['case', ['get', '_dim'], 0.3, 1],
        'circle-stroke-opacity': ['case', ['get', '_dim'], 0.3, 1]
      }
    });

    // Story playback (storyPlayer.js): its own source on top of everything else
    this.baseLayers = map.getStyle().layers.map(l => l.id).filter(id => id !== 'background' && id !== 'basemap');
    this.addStoryLayers();
  }

  /** Layers of a playing story: lines with a glow, places as dots, focused waypoints as a ring. */
  addStoryLayers() {
    const map = this.map;
    map.addSource(STORY, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    const isLine = ['==', ['get', 'kind'], 'line'];
    map.addLayer({
      id: 'story-lines-glow', type: 'line', source: STORY, filter: isLine,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': ['get', '_color'], 'line-width': ['+', ['get', '_width'], 5], 'line-blur': 4, 'line-opacity': ['*', 0.35, ['get', '_opacity']] }
    });
    map.addLayer({
      id: 'story-lines', type: 'line', source: STORY, filter: isLine,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': ['get', '_color'], 'line-width': ['get', '_width'], 'line-opacity': ['get', '_opacity'] }
    });
    map.addLayer({
      id: 'story-waypoints', type: 'circle', source: STORY, filter: ['==', ['get', 'kind'], 'waypoint'],
      paint: {
        'circle-radius': ['get', '_radius'], 'circle-color': 'rgba(0,0,0,0)',
        'circle-stroke-color': ['get', '_color'], 'circle-stroke-width': 2, 'circle-stroke-opacity': ['get', '_opacity']
      }
    });
    map.addLayer({
      id: 'story-nodes', type: 'circle', source: STORY, filter: ['==', ['get', 'kind'], 'node'],
      paint: {
        'circle-radius': ['get', '_radius'],
        'circle-color': ['get', '_color'],
        'circle-opacity': ['get', '_opacity'],
        'circle-stroke-color': ['case', ['get', '_focus'], '#fbbf24', '#0b0f19'],
        'circle-stroke-width': ['case', ['get', '_focus'], 2.5, 1.5],
        'circle-stroke-opacity': ['get', '_opacity']
      }
    });
  }

  /**
   * Story mode: the story's own layers replace everything else on the map
   * (infrastructure, trade view, place markers), so the picture is the one the
   * image export draws. The basemap stays.
   */
  setStoryMode(on) {
    this.storyMode = on;
    // Hides place markers, legend and view chip (main.css)
    document.body.classList.toggle('story-playing', on);
    this.popup?.remove();
    // The story panel covers part of the map: let the world move into the free part (as with the bottom sheet)
    this.setLoose(on);
    this.ready?.then(() => {
      for (const id of this.baseLayers) this.map.setLayoutProperty(id, 'visibility', on ? 'none' : 'visible');
      if (!on) this.setStoryFrame(null);
    });
  }

  /**
   * Draw one frame of a story: GeoJSON from frameFeatures() and the names of its places
   * (HTML labels, MapLibre has no font source here). null clears the story layers.
   */
  setStoryFrame(collection) {
    if (!this.map?.getSource(STORY)) return;
    this.map.getSource(STORY).setData(collection || { type: 'FeatureCollection', features: [] });
    this.setStoryLabels((collection?.features || []).filter(f => f.geometry.type === 'Point' && f.properties.name));
  }

  setStoryLabels(points) {
    this.storyLabels ||= new Map();
    const keep = new Set();
    for (const f of points) {
      const p = f.properties;
      keep.add(p.id);
      let label = this.storyLabels.get(p.id);
      if (!label) {
        const element = document.createElement('div');
        element.className = 'story-label';
        element.textContent = p.name;
        label = { element, marker: new maplibregl.Marker({ element, anchor: 'left', offset: [9, 0] }).setLngLat(f.geometry.coordinates).addTo(this.map) };
        this.storyLabels.set(p.id, label);
      }
      label.element.style.opacity = String(Math.max(0, Math.min(1, p._opacity)));
      label.element.classList.toggle('is-focus', Boolean(p._focus));
    }
    for (const [id, { marker }] of this.storyLabels) {
      if (keep.has(id)) continue;
      marker.remove();
      this.storyLabels.delete(id);
    }
  }

  /**
   * Set the camera of a story frame at once (the timeline does the interpolation, W7).
   * camera: { bounds, padding } or { center, zoom }; padding: the part the story panel covers.
   */
  jumpToStoryCamera(camera, padding) {
    const el = this.map?.getContainer();
    if (!camera || !el?.clientWidth || !el.clientHeight) return;
    if (camera.bounds) {
      const view = this.map.cameraForBounds(camera.bounds, { padding });
      if (view) this.map.jumpTo({ center: view.center, zoom: view.zoom });
    } else if (camera.center) {
      // Centre in the part of the map the panel leaves free
      const dx = ((padding?.left || 0) - (padding?.right || 0)) / 2;
      const dy = ((padding?.top || 0) - (padding?.bottom || 0)) / 2;
      this.map.jumpTo({ center: camera.center, zoom: camera.zoom ?? 2 });
      if (dx || dy) this.map.jumpTo({ center: this.map.unproject([el.clientWidth / 2 - dx, el.clientHeight / 2 - dy]) });
    }
  }

  /** Show the export/import view's countries and arcs (a FeatureCollection), or hide them (null). */
  setTrade(collection) {
    this.ready.then(() => {
      this.map.getSource(TRADE).setData(collection || { type: 'FeatureCollection', features: [] });
    });
    this.popup?.remove();
  }

  /** Fit a list of [lon, lat] points into view (export view: a country and its partners). */
  fitPoints(points, rightInset = this.rightInset?.() || 0) {
    if (!this.hasSize() || !points?.length) return;
    const bounds = featureBounds([{ geometry: { type: 'MultiPoint', coordinates: points } }]);
    if (bounds) this.map.fitBounds(bounds, { padding: this.padding(rightInset), maxZoom: 4, duration: 1200 });
  }

  bindLayerEvents() {
    const map = this.map;
    // Export/import view: tooltips from the features' own HTML, a click on a country selects it
    for (const layer of ['trade-countries', 'trade-arcs-hit']) {
      map.on('mousemove', layer, (e) => {
        const f = e.features?.[0];
        if (!f) return;
        map.getCanvas().style.cursor = 'pointer';
        this.popup.setLngLat(e.lngLat).setHTML(f.properties._tip).addTo(map);
      });
      map.on('mouseleave', layer, () => {
        map.getCanvas().style.cursor = '';
        this.popup.remove();
      });
    }
    map.on('click', 'trade-countries', (e) => {
      const code = e.features?.[0]?.properties.code;
      if (code) this.onCountryClick?.(code);
    });
    for (const layer of ['routes-hit', 'oil-fields-fill']) {
      map.on('mousemove', layer, (e) => {
        const f = e.features?.[0];
        if (!f) return;
        map.getCanvas().style.cursor = 'pointer';
        this.popup.setLngLat(e.lngLat).setHTML(this.tooltipHtml(this.featureById(f.properties.id))).addTo(map);
      });
      map.on('mouseleave', layer, () => {
        map.getCanvas().style.cursor = '';
        this.popup.remove();
      });
      map.on('click', layer, (e) => {
        const f = this.featureById(e.features?.[0]?.properties.id);
        if (f) inspector.show(f);
      });
    }
  }

  /** Route or oil field under a screen point (used to tell map clicks from feature clicks). */
  hitFeature(point) {
    if (!this.map?.getLayer('routes-hit')) return null;
    return this.map.queryRenderedFeatures(point, { layers: ['routes-hit', 'oil-fields-fill', 'trade-countries', 'trade-arcs-hit'] })[0] || null;
  }

  featureById(id) {
    return this.activeFeatures.find(f => f.properties?.id === id) || null;
  }

  tooltipHtml(feature) {
    const p = feature?.properties || {};
    if (feature?.geometry?.type === 'Polygon') {
      const reserves = Number(p.reserves_billion_bbl) || 20;
      return `<div class="text-xs font-sans">
        <strong class="text-white">${escapeHtml(p.name || 'Oil field')}</strong><br>
        <span class="text-amber-300">${escapeHtml(reserves)} bn bbl</span>
        ${p.country ? `<span class="text-slate-400"> · ${escapeHtml(p.country)}</span>` : ''}<br>
        <span class="text-slate-300">${escapeHtml(p.summary)}</span>
      </div>`;
    }
    const detail = feature?.geometry?.type === 'Point' ? (p.capacity || p.summary) : (p.flow_direction || p.summary);
    return `<div class="text-xs font-sans">
      <strong class="text-white">${escapeHtml(p.name)}</strong><br>
      <span class="text-slate-300">${escapeHtml(detail)}</span>
    </div>`;
  }

  /** Flowing dashes: one paint update per route type, about 30 times a second, from the time. */
  startFlow() {
    if (reducedMotion()) return;
    let last = 0;
    const tick = (now) => {
      if (now - last > 33 && this.map) {
        last = now;
        for (const type of ROUTE_TYPES) {
          this.map.setPaintProperty(`routes-${type}`, 'line-dasharray', shiftedDash(ROUTE_STYLES[type].dash, dashPhase(type, now)));
        }
      }
      this.flowFrame = requestAnimationFrame(tick);
    };
    this.flowFrame = requestAnimationFrame(tick);
  }

  /**
   * Collect the colors of all routes that start or end at the given node id
   * (via from_node_id / to_node_id). Returns colors in the global fixed order,
   * so the visual language stays consistent.
   */
  getConnectedRouteColors(nodeId, edges) {
    const found = new Set();
    if (!nodeId) return [];
    for (const edge of edges) {
      const p = edge.properties || {};
      if (p.from_node_id === nodeId || p.to_node_id === nodeId) found.add(getEdgeColor(edge));
    }
    return routeColorOrder().filter(c => found.has(c));
  }

  /** CSS border (conic gradient for several colours) from an ordered list of colours. */
  buildMultiColorBorder(colors) {
    if (!colors || colors.length === 0) return 'border: 2px solid rgba(255,255,255,0.55);';
    if (colors.length === 1) return `border: 2.5px solid ${colors[0]};`;
    const step = 100 / colors.length;
    const stops = colors.map((c, i) => `${c} ${(i * step).toFixed(1)}% ${((i + 1) * step).toFixed(1)}%`).join(', ');
    return `
      border: 2.5px solid transparent;
      background:
        linear-gradient(#0f172a, #0f172a) padding-box,
        conic-gradient(${stops}) border-box;
    `;
  }

  renderFeatures(features) {
    if (!this.map) return;
    this.activeFeatures = features;
    this.popup?.remove();
    const edges = features.filter(f => f.geometry?.type.includes('LineString'));
    const nodes = features.filter(f => f.geometry?.type === 'Point');

    // Markers are DOM elements: replace them right away
    for (const { marker } of this.markers.values()) marker.remove();
    this.markers.clear();
    nodes.forEach(node => this.renderNode(node, edges));

    // Layers: lines and polygons with their drawing properties precomputed
    const layerData = {
      type: 'FeatureCollection',
      features: features.filter(f => f.geometry && f.geometry.type !== 'Point').map(f => {
        const p = f.properties || {};
        if (f.geometry.type === 'Polygon') {
          const reserves = Number(p.reserves_billion_bbl) || 20;
          return { ...f, properties: { ...p, _fill: Math.min(0.22 + Math.log10(Math.max(reserves, 5)) * 0.06, 0.42) } };
        }
        // MultiLineStrings are drawn as LineStrings per part (same id, same style)
        return { ...f, properties: { ...p, _color: getEdgeColor(f), _width: (ROUTE_STYLES[p.type] || ROUTE_STYLES.pipeline).width } };
      }).flatMap(f => f.geometry.type === 'MultiLineString'
        ? f.geometry.coordinates.map(line => ({ ...f, geometry: { type: 'LineString', coordinates: line } }))
        : [f])
    };
    this.ready.then(() => {
      this.map.getSource(SOURCE).setData(layerData);
      this.applyHighlight();
    });
    this.applyHighlight();
  }

  renderNode(feature, edges = []) {
    const p = feature.properties || {};
    const { mainColor, glowColor, icon } = nodeLook(p);
    const borderStyle = this.buildMultiColorBorder(this.getConnectedRouteColors(p.id, edges));

    const element = document.createElement('div');
    element.className = 'custom-node-icon';
    element.innerHTML = `
      <div class="relative flex items-center justify-center cursor-pointer group" style="width: 36px; height: 36px;">
        <div class="absolute inset-0 rounded-full pulse-marker" style="background-color: ${glowColor};"></div>
        <div class="relative z-10 w-7 h-7 rounded-full flex items-center justify-center text-xs shadow-lg"
             style="background-color: ${mainColor}; color: #0f172a; ${borderStyle}">
          ${icon}
        </div>
      </div>`;
    element.setAttribute('role', 'button');
    element.setAttribute('aria-label', p.name || '');

    const lngLat = feature.geometry.coordinates;
    const marker = new maplibregl.Marker({ element, anchor: 'center' }).setLngLat(lngLat).addTo(this.map);

    element.addEventListener('mouseenter', () => {
      this.popup.setLngLat(lngLat).setHTML(this.tooltipHtml(feature)).addTo(this.map);
    });
    element.addEventListener('mouseleave', () => this.popup.remove());
    element.addEventListener('click', (e) => {
      e.stopPropagation();
      this.popup.remove();
      inspector.show(feature);
      this.map.panTo(lngLat);
    });

    this.markers.set(p.id, { marker, element });
  }

  /**
   * Emphasize one supply chain and fade everything else.
   * ids: Set of feature ids in the chain, or null to show the full map again.
   */
  highlightChain(ids, selectedId = null) {
    this.highlight = ids && ids.size > 1 ? { ids, selectedId } : null;
    this.applyHighlight();
  }

  applyHighlight() {
    if (!this.map) return;
    const active = Boolean(this.highlight);
    this.map.getContainer().classList.toggle('chain-active', active);
    for (const [id, { element }] of this.markers) {
      const inChain = active && this.highlight.ids.has(id);
      element.classList.toggle('in-chain', inChain);
      element.classList.toggle('chain-selected', active && id === this.highlight.selectedId);
      // Keep chain markers above the faded ones
      element.style.zIndex = inChain ? '2' : '';
    }
    if (!this.map.getSource(SOURCE)) return;
    for (const f of this.activeFeatures) {
      const id = f.properties?.id;
      if (!id || f.geometry?.type === 'Point') continue;
      const inChain = active && this.highlight.ids.has(id);
      this.map.setFeatureState({ source: SOURCE, id }, { dim: active && !inChain, inChain });
    }
  }

  /**
   * Padding that keeps the part of the map free that the open inspector covers:
   * the right side on wide screens (rightInset), the bottom sheet on phones (bottomInset()).
   */
  padding(rightInset = 0) {
    const bottom = this.bottomInset?.() || 0;
    this.setLoose(bottom > 0);
    const height = this.map?.getContainer().clientHeight || 0;
    // Keep at least a fifth of the map for the content on small screens
    const top = Math.min(60, Math.max(16, height * 0.08));
    return { top, left: 60, bottom: Math.min(top + bottom, Math.max(top, height * 0.78 - top)), right: 60 + rightInset };
  }

  /**
   * Phones with the bottom sheet open: the world map may move up into the part
   * above the sheet and zoom out further than the screen height allows. MapLibre
   * normally keeps the map filling the whole screen, so a country in the south
   * would stay hidden behind the sheet. Back to normal when the sheet closes.
   */
  setLoose(loose) {
    if (!this.map || Boolean(this.loose) === loose) return;
    this.loose = loose;
    if (loose) {
      this.map.setMinZoom(-1);
      this.map.setTransformConstrain((lngLat, zoom) => ({
        center: new maplibregl.LngLat(lngLat.lng, Math.max(-80, Math.min(80, lngLat.lat))),
        zoom: Math.max(-1, Math.min(this.map.getMaxZoom(), zoom))
      }));
    } else {
      this.map.setTransformConstrain(null);
      this.map.setMinZoom(0);
      // Let the normal rules take hold again (the map fills the screen)
      this.map.easeTo({ center: this.map.getCenter(), zoom: Math.max(this.map.getZoom(), 0), duration: 400 });
    }
  }

  /** Fit a set of features (e.g. a whole supply chain) into view. */
  fitFeatures(features, rightInset = 0) {
    if (!this.hasSize() || !features?.length) return;
    const bounds = featureBounds(features);
    if (!bounds) return;
    this.map.fitBounds(bounds, { padding: this.padding(rightInset), maxZoom: 6, duration: 1400 });
  }

  focusOilFields() {
    if (!this.map) return;
    // Wide view covering major global oil provinces
    this.map.flyTo({ center: [20, 25], zoom: 1.2, duration: 1600 });
  }

  /**
   * Center the map on a single feature (used for shared links).
   * Points get a regional zoom, lines and areas are fitted into view.
   * rightInset: width in px covered on the right (open inspector), so the
   * feature is centered in the part of the map that is still visible.
   */
  focusFeature(feature, rightInset = 0) {
    if (!this.hasSize() || !feature?.geometry) return;
    if (feature.geometry.type === 'Point') {
      const zoom = Math.max(this.map.getZoom(), 6);
      this.map.flyTo({ center: feature.geometry.coordinates, zoom, offset: [-rightInset / 2, -(this.bottomInset?.() || 0) / 2], duration: 1200 });
      return;
    }
    const bounds = featureBounds([feature]);
    if (bounds) this.map.fitBounds(bounds, { padding: this.padding(rightInset), maxZoom: 7, duration: 1200 });
  }

  /** Camera moves need a map with a size (its section may be hidden while the viewport changes). */
  hasSize() {
    if (!this.map) return false;
    this.map.resize();
    const el = this.map.getContainer();
    return el.clientWidth > 0 && el.clientHeight > 0;
  }

  focusGermany() {
    this.map?.flyTo({ ...GERMANY, duration: 1500 });
  }

  focusWorld() {
    this.map?.flyTo({ center: [15, 25], zoom: 1, duration: 1400 });
  }

  focusGlobalRoute() {
    this.map?.flyTo({ center: [-30, 20], zoom: 2, duration: 1800 });
  }

  invalidateSize() {
    if (!this.map) return;
    setTimeout(() => this.map.resize(), 150);
    setTimeout(() => this.map.resize(), 350);
  }
}

/** Fill colour, glow and emoji of a place marker. */
function nodeLook(p) {
  switch (p.type) {
    case 'extraction_site': return { mainColor: '#c084fc', glowColor: 'rgba(192, 132, 252, 0.55)', icon: '⛏️' };
    case 'power_plant': {
      // Wind farm, power station … in the colour of the electricity it generates
      const c = goods.color(p.resource);
      return { mainColor: c, glowColor: withAlpha(c, 0.5), icon: '🌬️' };
    }
    case 'import_hub': return { mainColor: '#38bdf8', glowColor: 'rgba(56, 189, 248, 0.5)', icon: '⚓' };
    case 'transit_point': return { mainColor: '#22d3ee', glowColor: 'rgba(34, 211, 238, 0.45)', icon: '🧭' };
    case 'storage_hub': return { mainColor: '#10b981', glowColor: 'rgba(16, 185, 129, 0.5)', icon: '🏬' };
    case 'processing_hub': {
      // Refinery 🏭, gas hub 🔥, cathode plant 🔋 … in the colour of the good it processes
      const c = goods.color(p.resource);
      return { mainColor: c, glowColor: withAlpha(c, 0.5), icon: goods.processingIcon(p.resource) };
    }
    default: return { mainColor: '#f59e0b', glowColor: 'rgba(245, 158, 11, 0.45)', icon: '📍' };
  }
}

export const mapController = new MapController();
