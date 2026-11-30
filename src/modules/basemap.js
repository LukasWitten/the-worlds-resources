/**
 * Basemap settings shared by the map page (MapLibre) and the homepage map:
 * provider (CARTO or Esri), the CARTO key, tile URLs and the attribution.
 *
 * A2a, option A (docs/a2a-maplibre-plan.md): the same raster tiles as before,
 * now drawn by MapLibre. A vector style can follow as a separate step.
 */

// =========================================================================
// Project CARTO basemap keys. They are public by nature (sent with every tile
// request) and restricted by HTTP referrer in the CARTO dashboard:
//  - production key: theworldsresources.org / .com (with and without www)
//  - local key:      localhost, 127.0.0.1, *.localhost
// =========================================================================
const CARTO_KEY_PRODUCTION = 'cb1_5axy_1_4f1f333309a9b1bc4633b172';
const CARTO_KEY_LOCAL = 'cb1_5axy_2_2d564d6ce4dbe4c07cae3fc8';

const LOCAL_HOST_PATTERN = /^(localhost|127\.0\.0\.1|.+\.localhost)$/;
const isLocalHost = typeof window !== 'undefined' && LOCAL_HOST_PATTERN.test(window.location.hostname);

export const DEFAULT_CARTO_API_KEY = isLocalHost ? CARTO_KEY_LOCAL : CARTO_KEY_PRODUCTION;
const PROJECT_CARTO_KEYS = new Set([CARTO_KEY_PRODUCTION, CARTO_KEY_LOCAL]);

const storage = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* private mode: not persisted */ } },
  remove(key) { try { localStorage.removeItem(key); } catch { /* ignore */ } }
};

/** A key the visitor entered themselves (project keys saved by older versions are ignored). */
function readCustomCartoKey() {
  const stored = storage.get('carto_api_key');
  return stored && !PROJECT_CARTO_KEYS.has(stored) ? stored : '';
}

class Basemap {
  constructor() {
    // A key the visitor saved in the basemap dialog wins over the project default
    this.cartoApiKey = readCustomCartoKey() || DEFAULT_CARTO_API_KEY || '';
    this.currentProvider = storage.get('tile_provider') || (this.cartoApiKey ? 'carto' : 'esri');
    this.listeners = new Set();
  }

  /** Tile URL templates ({z}/{x}/{y}) for the current provider; retina tiles where available. */
  tiles() {
    if (this.currentProvider === 'carto') {
      const key = this.cartoApiKey || DEFAULT_CARTO_API_KEY;
      const query = key ? `?key=${encodeURIComponent(key)}` : '';
      const retina = typeof window !== 'undefined' && window.devicePixelRatio > 1 ? '@2x' : '';
      return ['a', 'b', 'c', 'd'].map(s => `https://${s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}${retina}.png${query}`);
    }
    // Esri World Dark Gray Canvas: free, no watermark
    return ['https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'];
  }

  /** Leaflet-style template ({s} subdomains) for the homepage map, which still uses Leaflet. */
  leafletTemplate() {
    if (this.currentProvider === 'carto') {
      const key = this.cartoApiKey || DEFAULT_CARTO_API_KEY;
      return { url: `https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png${key ? `?key=${encodeURIComponent(key)}` : ''}`, options: { maxZoom: 19, subdomains: 'abcd' } };
    }
    return { url: this.tiles()[0], options: { maxZoom: 16 } };
  }

  maxZoom() {
    return this.currentProvider === 'carto' ? 19 : 16;
  }

  /** Attribution HTML for the current provider. */
  attributionHtml() {
    return this.currentProvider === 'carto'
      ? '&copy; <a href="https://carto.com/">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      : '&copy; <a href="https://www.esri.com/">Esri</a> &copy; OpenStreetMap contributors';
  }

  /** Switch provider (basemap dialog); fn() of every subscriber redraws the basemap. */
  setProvider(provider, apiKey = '') {
    this.currentProvider = provider || 'carto';
    const customKey = apiKey ? apiKey.trim() : '';
    const isCustom = customKey && !PROJECT_CARTO_KEYS.has(customKey);
    this.cartoApiKey = isCustom ? customKey : (DEFAULT_CARTO_API_KEY || '');
    storage.set('tile_provider', this.currentProvider);
    // Only persist keys the visitor entered; project keys always come from the code
    if (isCustom) storage.set('carto_api_key', customKey);
    else storage.remove('carto_api_key');
    for (const fn of this.listeners) fn();
  }

  onChange(fn) {
    this.listeners.add(fn);
  }
}

export const basemap = new Basemap();
