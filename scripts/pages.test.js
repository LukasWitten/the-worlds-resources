import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageFor, routePageFor } from '../src/modules/pages.js';
import { DEFAULT_STATE } from '../src/modules/mapState.js';

const index = {
  countries: { CL: 'chile', DE: 'germany' },
  resources: { lithium: 'lithium', crude_oil: 'crude-oil' },
  routes: { 'lithium|CL|CN': 'chile-china-lithium' },
  infrastructure: ['refinery-rheinland', 'a/b'],
  stories: ['lebkuchen']
};
const state = (patch) => ({ ...DEFAULT_STATE, ...patch });

test('an open feature links to its infrastructure page', () => {
  assert.deepEqual(pageFor(state({ feature: 'refinery-rheinland', country: 'DE' }), index),
    { type: 'infrastructure', path: '/infrastructure/refinery-rheinland' });
  assert.equal(pageFor(state({ feature: 'a/b' }), index).path, '/infrastructure/a%2Fb');
  assert.equal(pageFor(state({ feature: 'unknown' }), index), null);
});

test('a country links to its country page, a direction to the table', () => {
  assert.equal(pageFor(state({ country: 'CL' }), index).path, '/countries/chile');
  assert.equal(pageFor(state({ view: 'good', good: 'lithium', country: 'CL' }), index).path, '/countries/chile');
  assert.equal(pageFor(state({ country: 'DE', direction: 'import' }), index).path, '/countries/germany#imports');
  assert.equal(pageFor(state({ country: 'CL', direction: 'export' }), index).path, '/countries/chile#exports');
});

test('a country without a page falls back to the resource page', () => {
  assert.equal(pageFor(state({ view: 'good', good: 'lithium', country: 'XX' }), index).path, '/resources/lithium');
  assert.equal(pageFor(state({ country: 'XX' }), index), null);
});

test('the resource view links to the resource page', () => {
  assert.deepEqual(pageFor(state({ view: 'good', good: 'crude_oil' }), index), { type: 'resource', path: '/resources/crude-oil' });
  assert.equal(pageFor(state({ view: 'good', good: 'natural_gas' }), index), null);
  assert.equal(pageFor(state({ good: 'lithium' }), index), null, 'a good outside the resource view is ignored');
});

test('overview and missing index give no page', () => {
  assert.equal(pageFor(state({}), index), null);
  assert.equal(pageFor(state({ country: 'CL' }), null), null);
});

test('routePageFor finds a route by origin, destination and good', () => {
  assert.equal(routePageFor('CL', 'CN', 'lithium', index), '/routes/chile-china-lithium');
  assert.equal(routePageFor('CN', 'CL', 'lithium', index), null);
  assert.equal(routePageFor('CL', 'CN', 'lithium', null), null);
});

test('a story links to its page, a step to its section', () => {
  assert.deepEqual(pageFor(state({ story: 'lebkuchen' }), index), { type: 'story', path: '/stories/lebkuchen' });
  assert.equal(pageFor(state({ story: 'lebkuchen', step: 3, feature: 'refinery-rheinland' }), index).path, '/stories/lebkuchen#step-3');
  assert.equal(pageFor(state({ story: 'unknown' }), index), null);
});
