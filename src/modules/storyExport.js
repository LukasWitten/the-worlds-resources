/**
 * Image export (stage C1): a story step or the current map view as a PNG.
 *
 * An invisible MapLibre map of fixed size draws the same frame the live map
 * shows (frameAt → frameFeatures, W7), on country outlines from Natural Earth
 * instead of map tiles (SEO decision E9, vision assessment 1.3 point 6: no
 * tile licences to observe). Title, text, sources and the site's address are
 * drawn into the image, so it can go straight onto a slide or a post.
 *
 * Loaded only when someone exports (dynamic import), together with the outlines.
 */

import maplibregl from './maplibre.js';
import { frameAt, stepStart, stepDuration, TRANSITION_SHARE } from './story.js';
import { frameFeatures } from './storyScene.js';
import { addStoryLayers } from './storyLayers.js';
import { zipFiles } from './zip.js';

/** Output formats: size, and where map and text go. */
export const FORMATS = {
  '16x9': { w: 1920, h: 1080, label: 'Slide 16:9' },
  '4x5': { w: 1080, h: 1350, label: 'Post 4:5' },
  '9x16': { w: 1080, h: 1920, label: 'Story 9:16' }
};

const C = { bg: '#0b1120', land: '#1e293b', border: '#334155', text: '#f8fafc', body: '#cbd5e1', muted: '#94a3b8', accent: '#fbbf24' };
const SITE = 'theworldsresources.org';

let worldPromise = null;
/** Country outlines (Natural Earth 1:50m, simplified) as GeoJSON. */
function worldOutlines() {
  worldPromise ||= import('../data/world.json').then(m => {
    const data = m.default || m;
    return {
      type: 'FeatureCollection',
      features: data.countries.map(c => ({
        type: 'Feature',
        properties: { iso2: c.iso2 },
        geometry: { type: 'MultiPolygon', coordinates: c.rings.map(r => [r]) }
      }))
    };
  });
  return worldPromise;
}

/** Layout of a format: the map's box and the text box (in image pixels). */
function layout(fmt) {
  const { w, h } = fmt;
  if (w > h) {
    // Slide: map over the whole picture, text in a panel on the left
    return { map: { x: 0, y: 0, w, h }, text: { x: 64, y: 96, w: 600, h: h - 220 }, padding: { top: 80, bottom: 110, left: 760, right: 80 }, footer: h - 48 };
  }
  const top = w * 0.04 + (h > 1.5 * w ? 180 : 0); // 9:16 keeps text out of the zones apps cover
  const textH = h > 1.5 * w ? 520 : 400;
  const mapY = top + textH;
  const mapH = h - mapY - (h > 1.5 * w ? 300 : 110);
  return { map: { x: 0, y: mapY, w, h: mapH }, text: { x: 64, y: top + 40, w: w - 128, h: textH - 40 }, padding: { top: 40, bottom: 40, left: 50, right: 50 }, footer: h - (h > 1.5 * w ? 250 : 48) };
}

/** An invisible map of a fixed size, drawn without device pixel scaling. */
async function offscreenMap(width, height) {
  const container = document.createElement('div');
  container.style.cssText = `position:fixed;left:-${width + 100}px;top:0;width:${width}px;height:${height}px;pointer-events:none;`;
  container.setAttribute('aria-hidden', 'true');
  document.body.appendChild(container);
  const world = await worldOutlines();
  const map = new maplibregl.Map({
    container,
    style: {
      version: 8,
      sources: { world: { type: 'geojson', data: world } },
      layers: [
        { id: 'background', type: 'background', paint: { 'background-color': C.bg } },
        { id: 'land', type: 'fill', source: 'world', paint: { 'fill-color': C.land } },
        { id: 'borders', type: 'line', source: 'world', paint: { 'line-color': C.border, 'line-width': 0.8 } }
      ]
    },
    interactive: false,
    attributionControl: false,
    canvasContextAttributes: { preserveDrawingBuffer: true },
    pixelRatio: 1,
    fadeDuration: 0,
    renderWorldCopies: true
  });
  map.setTransformConstrain?.((lngLat, zoom) => ({ center: new maplibregl.LngLat(lngLat.lng, Math.max(-80, Math.min(80, lngLat.lat))), zoom }));
  await new Promise(resolve => map.once('load', resolve));
  addStoryLayers(map);
  return { map, remove: () => { map.remove(); container.remove(); } };
}

const idle = (map) => new Promise(resolve => {
  map.once('idle', resolve);
  map.triggerRepaint();
});

/** Break text into lines that fit a width. */
function wrap(ctx, text, maxWidth) {
  const lines = [];
  // Keep "39 %" together
  for (const para of String(text || '').replace(/(\d) %/g, '$1\u00a0%').split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
  }
  return lines;
}

function font(size, weight = 400) {
  const family = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
  return `${weight} ${size}px ${family}`;
}

/** Text block: kicker, title, text, sources; shrinks the type until it fits the box. */
function drawText(ctx, box, { kicker, title, text, sources }, slide) {
  for (let k = 1; k >= 0.6; k -= 0.05) {
    const sizes = { kicker: 22 * k, title: (slide ? 54 : 58) * k, text: (slide ? 30 : 34) * k, sources: 20 * k };
    ctx.font = font(sizes.title, 700);
    const titleLines = wrap(ctx, title, box.w);
    ctx.font = font(sizes.text);
    const textLines = wrap(ctx, text, box.w);
    ctx.font = font(sizes.sources);
    const sourceLines = sources ? wrap(ctx, sources, box.w) : [];
    const height = sizes.kicker * 2 + titleLines.length * sizes.title * 1.15 + 20 + textLines.length * sizes.text * 1.4 + (sourceLines.length ? 24 + sourceLines.length * sizes.sources * 1.4 : 0);
    if (height > box.h && k > 0.62) continue;

    if (slide) {
      // Dark panel behind the text so it reads on any part of the map
      ctx.fillStyle = 'rgba(11, 17, 32, 0.88)';
      roundRect(ctx, box.x - 36, box.y - 40, box.w + 72, Math.min(box.h, height) + 80, 28);
      ctx.fill();
    }
    let y = box.y;
    ctx.textBaseline = 'top';
    ctx.fillStyle = C.accent;
    ctx.font = font(sizes.kicker, 700);
    ctx.fillText(kicker.toUpperCase(), box.x, y);
    y += sizes.kicker * 2;
    ctx.fillStyle = C.text;
    ctx.font = font(sizes.title, 700);
    for (const line of titleLines) { ctx.fillText(line, box.x, y); y += sizes.title * 1.15; }
    y += 20;
    ctx.fillStyle = C.body;
    ctx.font = font(sizes.text);
    for (const line of textLines) { ctx.fillText(line, box.x, y); y += sizes.text * 1.4; }
    if (sourceLines.length) {
      y += 24;
      ctx.fillStyle = C.muted;
      ctx.font = font(sizes.sources);
      for (const line of sourceLines) { ctx.fillText(line, box.x, y); y += sizes.sources * 1.4; }
    }
    return;
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Names of the places next to their dots (as on the live map). */
function drawLabels(ctx, map, offset, features) {
  ctx.textBaseline = 'middle';
  for (const f of features) {
    const p = f.properties;
    if (f.geometry.type !== 'Point' || !p.name || p._opacity < 0.05) continue;
    const pt = map.project(f.geometry.coordinates);
    const x = offset.x + pt.x + (p._radius || 6) + 6;
    const y = offset.y + pt.y;
    if (x < offset.x || x > offset.x + offset.w || y < offset.y || y > offset.y + offset.h) continue;
    ctx.font = font(p._focus ? 22 : 18, 600);
    ctx.globalAlpha = Math.min(1, p._opacity * 1.2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = C.bg;
    ctx.strokeText(p.name, x, y);
    ctx.fillStyle = p._focus ? '#fde68a' : C.body;
    ctx.fillText(p.name, x, y);
    ctx.globalAlpha = 1;
  }
}

/**
 * Render one frame of a scene to a PNG blob.
 * frame: frameAt(scene.story, t); kicker: small line above the title.
 */
async function renderFrame(handle, scene, frame, fmt, { kicker, credits, bare = false }) {
  const L = layout(fmt);
  const { map } = handle;
  const features = frameFeatures(scene, frame);
  map.getSource('story').setData(features);
  const camera = frame.camera;
  if (camera?.bounds) {
    const view = map.cameraForBounds(camera.bounds, { padding: L.padding });
    if (view) map.jumpTo({ center: view.center, zoom: view.zoom });
  } else if (camera?.center) {
    map.jumpTo({ center: camera.center, zoom: camera.zoom ?? 2 });
  }
  await idle(map);

  const canvas = document.createElement('canvas');
  canvas.width = fmt.w;
  canvas.height = fmt.h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, fmt.w, fmt.h);
  ctx.drawImage(map.getCanvas(), L.map.x, L.map.y, L.map.w, L.map.h);
  drawLabels(ctx, map, L.map, features.features);

  const sources = (frame.step.sourceIds || []).map(id => scene.sources.get(id)).filter(Boolean).map(s => s.publisher || s.title);
  // bare: the map only, for slides that carry title and text as editable text (PowerPoint)
  if (!bare) drawText(ctx, L.text, { kicker, title: frame.title || '', text: frame.text || '', sources: sources.length ? `Sources: ${sources.join('; ')}` : '' }, fmt.w > fmt.h);

  // Footer: site, licence, map credit
  ctx.textBaseline = 'alphabetic';
  ctx.font = font(22, 600);
  ctx.fillStyle = C.text;
  ctx.fillText(SITE, 64, L.footer);
  ctx.font = font(18);
  ctx.fillStyle = C.muted;
  const credit = `${credits} · Map: Natural Earth · CC BY 4.0`;
  ctx.textAlign = 'right';
  ctx.fillText(credit, fmt.w - 64, L.footer);
  ctx.textAlign = 'left';

  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}

/** The moment a step is shown in the export: its transition is over, everything has grown in. */
const holdTime = (story, i) => stepStart(story, i) + stepDuration(story.steps[i]) * TRANSITION_SHARE + 1;

export const slug = (s) => String(s || 'map').toLowerCase().normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'map';

/** Data credit for the footer: the scene's own or its sources' publishers. */
export function creditsOf(scene) {
  if (scene.credits) return scene.credits;
  const pubs = [...new Set([...scene.sources.values()].map(s => s.publisher).filter(Boolean))];
  return pubs.length > 1 ? `Data: ${pubs[0]} and others` : pubs.length ? `Data: ${pubs[0]}` : 'Data: see the sources on the site';
}

/**
 * Draw story steps as PNG blobs (0-based indices). bare: without title and text.
 * Returns [{ index, name, blob }].
 */
export async function renderSteps(scene, { steps, format = '16x9', onProgress, kicker = null, bare = false } = {}) {
  const fmt = FORMATS[format] || FORMATS['16x9'];
  const story = scene.story;
  const title = scene.meta?.title || 'Story';
  const credits = creditsOf(scene);
  // The invisible map has the size of the map's box in the image, so it is drawn 1:1
  const box = layout(fmt).map;
  const handle = await offscreenMap(box.w, box.h);
  try {
    const files = [];
    for (const [n, i] of steps.entries()) {
      onProgress?.(n, steps.length);
      const frame = frameAt(story, holdTime(story, i));
      const blob = await renderFrame(handle, scene, frame, fmt, { kicker: kicker || `${title} · ${i + 1} / ${story.steps.length}`, credits, bare });
      files.push({ index: i, name: `${String(i + 1).padStart(2, '0')}-${slug(story.steps[i].title)}.png`, blob });
    }
    return files;
  } finally {
    handle.remove();
  }
}

/**
 * Export story steps as PNG.
 * steps: list of 0-based step indices; one step → one PNG, several → one ZIP.
 * Returns { blob, filename }.
 */
export async function exportStory(scene, { steps, format = '16x9', onProgress, kicker = null } = {}) {
  const title = scene.meta?.title || 'Story';
  const files = await renderSteps(scene, { steps, format, onProgress, kicker });
  if (files.length === 1) return { blob: files[0].blob, filename: scene.story.steps.length === 1 ? `${slug(title)}-${format}.png` : `${slug(title)}-${files[0].name}` };
  return { blob: await zipFiles(files), filename: `${slug(title)}-${format}.zip` };
}

/** Save a blob under a file name (download link). */
export function saveBlob({ blob, filename }) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
