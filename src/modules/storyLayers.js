/**
 * Map layers of a story frame (frameFeatures() in storyScene.js), shared by the
 * live map (map.js) and the image export (storyExport.js), so both draw the
 * same picture: areas, lines with a glow, focused waypoints as a ring, places as dots.
 * Place names are not a layer (the styles have no font source): the live map
 * shows them as HTML labels, the export draws them onto the image.
 */

export const STORY_SOURCE = 'story';

export function addStoryLayers(map, source = STORY_SOURCE) {
  map.addSource(source, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  const isLine = ['==', ['get', 'kind'], 'line'];
  map.addLayer({
    id: 'story-areas', type: 'fill', source, filter: ['==', ['get', 'kind'], 'area'],
    paint: { 'fill-color': ['get', '_color'], 'fill-opacity': ['*', 0.35, ['get', '_opacity']], 'fill-outline-color': ['get', '_color'] }
  });
  map.addLayer({
    id: 'story-lines-glow', type: 'line', source, filter: isLine,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': ['get', '_color'], 'line-width': ['+', ['get', '_width'], 5], 'line-blur': 4, 'line-opacity': ['*', 0.35, ['get', '_opacity']] }
  });
  map.addLayer({
    id: 'story-lines', type: 'line', source, filter: isLine,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': ['get', '_color'], 'line-width': ['get', '_width'], 'line-opacity': ['get', '_opacity'] }
  });
  map.addLayer({
    id: 'story-waypoints', type: 'circle', source, filter: ['==', ['get', 'kind'], 'waypoint'],
    paint: {
      'circle-radius': ['get', '_radius'], 'circle-color': 'rgba(0,0,0,0)',
      'circle-stroke-color': ['get', '_color'], 'circle-stroke-width': 2, 'circle-stroke-opacity': ['get', '_opacity']
    }
  });
  map.addLayer({
    id: 'story-nodes', type: 'circle', source, filter: ['==', ['get', 'kind'], 'node'],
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
