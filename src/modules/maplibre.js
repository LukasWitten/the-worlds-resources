/**
 * MapLibre GL, set up once for the whole site. Since v6 the package is an ES
 * module with a self-contained module worker; the worker is served as an own
 * file from our origin (the CSP allows workers only from 'self' and blob:).
 * Import maplibregl from here, not from the package.
 */
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';

maplibregl.setWorkerUrl(workerUrl);

export default maplibregl;
