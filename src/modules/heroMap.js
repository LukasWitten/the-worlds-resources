/**
 * Homepage hero: a live, non-interactive MapLibre map that shows the real data
 * and highlights one featured supply chain at a time (A2a step 5).
 *
 * All features are drawn faintly; the featured chain is drawn on top through
 * layer filters. The routes' dashes flow from the time (W7, src/modules/mapStyle.js).
 * Zoom levels are one lower than in the former Leaflet map (512 px tiles).
 */

import maplibregl from './maplibre.js';
import { basemap } from './basemap.js';
import { dataService } from './dataService.js';
import { supplyChain } from './supplyChain.js';
import { getEdgeColor } from './colors.js';
import { escapeHtml } from './html.js';
import { goods } from './goods.js';
import { featureBounds, shiftedDash, DASH_STEPS } from './mapStyle.js';
import { HERO_CHAINS as FEATURED_CHAINS } from '../lib/featured.js';

const CYCLE_MS = 8000;
const SOURCE = 'hero';
/** Hero dashes in line widths (the old "6 8" px at about 3.5 px) and their slow flow. */
const HERO_DASH = [1.7, 2.3];
const HERO_SPEED = 0.7; // line widths per second
const NONE = ['in', ['get', 'id'], ['literal', []]];

class HeroMap {
  constructor() {
    this.map = null;
    this.index = 0;
    this.timer = null;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  }

  init(containerId) {
    this.el = document.getElementById(containerId);
    if (!this.el || this.map) return;

    // Start on the first chain right away (its bounds are computed at build time), so the
    // tiles loaded now are the ones still shown after the data arrives
    const start = this.startBounds();
    this.map = new maplibregl.Map({
      container: this.el,
      style: {
        version: 8,
        sources: { basemap: { type: 'raster', tiles: basemap.tiles(), tileSize: 256, maxzoom: basemap.maxZoom() } },
        layers: [
          { id: 'background', type: 'background', paint: { 'background-color': '#0b0f19' } },
          { id: 'basemap', type: 'raster', source: 'basemap' }
        ]
      },
      ...(start && this.hasSize() ? { bounds: start, fitBoundsOptions: { padding: this.padding(), maxZoom: 5 } } : { center: [0, 40], zoom: 2 }),
      interactive: false,
      attributionControl: false
    });
    this.map.addControl(new maplibregl.AttributionControl({ compact: false, customAttribution: basemap.attributionHtml() }), 'top-right');
    this.ready = new Promise(resolve => this.map.once('load', resolve)).then(() => this.addLayers());

    // The home section can be hidden at start: refit once it gets a size
    if ('ResizeObserver' in window) {
      new ResizeObserver(() => {
        if (!this.hasSize()) return;
        this.map.resize();
        this.focus(false);
      }).observe(this.el);
    }

    document.getElementById('hero-chain-dots')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-chain-index]');
      if (!btn) return;
      this.show(Number(btn.dataset.chainIndex));
      this.restartCycle();
    });
  }

  addLayers() {
    const map = this.map;
    map.addSource(SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    const isArea = ['==', ['geometry-type'], 'Polygon'];
    const isLine = ['==', ['geometry-type'], 'LineString'];
    const isPoint = ['==', ['geometry-type'], 'Point'];
    // Everything, faint
    map.addLayer({ id: 'areas', type: 'fill', source: SOURCE, filter: isArea, paint: { 'fill-color': '#f59e0b', 'fill-opacity': 0.05 } });
    map.addLayer({ id: 'areas-line', type: 'line', source: SOURCE, filter: isArea, paint: { 'line-color': '#f59e0b', 'line-width': 1, 'line-opacity': 0.15 } });
    map.addLayer({ id: 'lines', type: 'line', source: SOURCE, filter: isLine, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', '_color'], 'line-width': 1.5, 'line-opacity': 0.12 } });
    map.addLayer({ id: 'nodes', type: 'circle', source: SOURCE, filter: isPoint, paint: { 'circle-radius': 3, 'circle-color': '#0b0f19', 'circle-stroke-color': ['get', '_color'], 'circle-stroke-width': 2, 'circle-opacity': 0.2, 'circle-stroke-opacity': 0.2 } });
    // The featured chain on top (filters set in show())
    map.addLayer({ id: 'chain-areas', type: 'fill', source: SOURCE, filter: NONE, paint: { 'fill-color': '#f59e0b', 'fill-opacity': 0.35 } });
    map.addLayer({ id: 'chain-areas-line', type: 'line', source: SOURCE, filter: NONE, paint: { 'line-color': '#f59e0b', 'line-width': 1, 'line-opacity': 0.9 } });
    map.addLayer({ id: 'chain-lines', type: 'line', source: SOURCE, filter: NONE, layout: { 'line-cap': 'butt', 'line-join': 'round' }, paint: { 'line-color': ['get', '_color'], 'line-width': 3.5, 'line-dasharray': HERO_DASH } });
    map.addLayer({ id: 'chain-nodes', type: 'circle', source: SOURCE, filter: NONE, paint: { 'circle-radius': 5.5, 'circle-color': '#0b0f19', 'circle-stroke-color': ['get', '_color'], 'circle-stroke-width': 2 } });
    this.startFlow();
  }

  /** Draw all datasets once they are loaded. */
  render() {
    if (!this.map) return;
    const features = dataService.getAllFeatures().filter(f => f.geometry).flatMap(f => {
      const p = f.properties || {};
      const type = f.geometry.type;
      const color = type === 'Point' ? goods.color(p.resource) : type.includes('LineString') ? getEdgeColor(f) : '#f59e0b';
      const props = { id: p.id, _color: color };
      if (type === 'MultiLineString') return f.geometry.coordinates.map(line => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: line }, properties: props }));
      return [{ type: 'Feature', geometry: f.geometry, properties: props }];
    });
    this.ready.then(() => {
      this.map.getSource(SOURCE).setData({ type: 'FeatureCollection', features });
      this.show(this.index, false);
    });
    this.restartCycle();
  }

  show(index, animate = true) {
    const featured = FEATURED_CHAINS[index];
    const chain = featured && supplyChain.getChain(featured.id);
    if (!chain) return;
    this.index = index;
    this.chain = chain;

    this.ready?.then(() => {
      const inChain = ['in', ['get', 'id'], ['literal', [...chain.ids]]];
      const geometry = (t) => ['all', ['==', ['geometry-type'], t], inChain];
      this.map.setFilter('chain-areas', geometry('Polygon'));
      this.map.setFilter('chain-areas-line', geometry('Polygon'));
      this.map.setFilter('chain-lines', geometry('LineString'));
      this.map.setFilter('chain-nodes', geometry('Point'));
    });

    this.updateCaption(featured, chain);
    this.focus(animate);
  }

  focus(animate = true) {
    if (!this.chain || !this.hasSize()) return;
    const bounds = featureBounds(supplyChain.features(this.chain));
    if (!bounds) return;
    const options = { padding: this.padding(), maxZoom: 5 };
    if (animate && !this.reducedMotion) this.map.fitBounds(bounds, { ...options, duration: 1800 });
    else this.map.fitBounds(bounds, { ...options, animate: false });
  }

  /** Padding that keeps the chain clear of the headline (wide screens) and the caption. */
  padding() {
    const width = this.el.clientWidth;
    const wide = width >= 1024;
    return { left: wide ? Math.round(width * 0.42) : 24, top: wide ? 48 : 24, right: wide ? 96 : 24, bottom: wide ? 110 : 56 };
  }

  /** Bounds of the first chain from the data-bounds attribute ([[south, west], [north, east]]) as [[w, s], [e, n]]. */
  startBounds() {
    try {
      const b = JSON.parse(this.el.dataset.bounds || 'null');
      return b ? [[b[0][1], b[0][0]], [b[1][1], b[1][0]]] : null;
    } catch {
      return null;
    }
  }

  /** Flowing dashes of the highlighted chain, from the time (W7). */
  startFlow() {
    if (this.reducedMotion) return;
    const length = HERO_DASH[0] + HERO_DASH[1];
    let lastStep = -1;
    const tick = (now) => {
      const raw = (length - ((HERO_SPEED * now) / 1000) % length) % length;
      const step = Math.floor((raw / length) * DASH_STEPS) % DASH_STEPS;
      if (step !== lastStep && this.el.offsetParent) {
        lastStep = step;
        this.map.setPaintProperty('chain-lines', 'line-dasharray', shiftedDash(HERO_DASH, (step / DASH_STEPS) * length));
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  updateCaption(featured, chain) {
    const caption = document.getElementById('hero-chain-caption');
    if (caption) {
      const steps = supplyChain.steps(chain);
      const countries = supplyChain.countries(chain);
      // German homepage (/de): German caption; the map itself is English, so the link goes to /map directly
      const de = document.documentElement.lang === 'de';
      const text = de
        ? { now: 'Gerade zu sehen', title: featured.title_de || featured.title, href: '/map#map/', meta: `${steps} Schritte · ${countries} ${countries === 1 ? 'Land' : 'Länder'}` }
        : { now: 'Now showing', title: featured.title, href: '#map/', meta: `${steps} steps · ${countries} ${countries === 1 ? 'country' : 'countries'}` };
      caption.innerHTML = `
        <span class="block text-[11px] uppercase tracking-wider text-slate-400">${text.now}</span>
        <a href="${text.href}${encodeURIComponent(featured.id)}" class="text-sm font-medium text-white hover:text-amber-200 transition"${de ? ' hreflang="en"' : ''}>${escapeHtml(text.title)} →</a>
        <span class="block text-xs text-slate-400">${text.meta}</span>`;
    }
    document.querySelectorAll('#hero-chain-dots [data-chain-index]').forEach((dot) => {
      const active = Number(dot.dataset.chainIndex) === this.index;
      dot.classList.toggle('bg-white', active);
      dot.classList.toggle('bg-slate-600', !active);
      dot.setAttribute('aria-pressed', String(active));
    });
  }

  restartCycle() {
    clearInterval(this.timer);
    if (this.reducedMotion) return;
    this.timer = setInterval(() => {
      // Only move while the homepage is actually visible
      if (document.hidden || !this.el.offsetParent) return;
      this.show((this.index + 1) % FEATURED_CHAINS.length);
    }, CYCLE_MS);
  }

  hasSize() {
    return Boolean(this.el && this.el.clientWidth > 0 && this.el.clientHeight > 0);
  }
}

export const heroMap = new HeroMap();
