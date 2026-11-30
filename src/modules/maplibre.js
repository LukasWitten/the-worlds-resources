/**
 * MapLibre GL, set up once for the whole site: the CSP build with its worker
 * served as an own file (the CSP allows workers only from our origin).
 * Import maplibregl from here, not from the package.
 */
import maplibregl from 'maplibre-gl/dist/maplibre-gl-csp.js';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-csp-worker.js?url';
import 'maplibre-gl/dist/maplibre-gl.css';

maplibregl.setWorkerUrl(workerUrl);

export default maplibregl;
