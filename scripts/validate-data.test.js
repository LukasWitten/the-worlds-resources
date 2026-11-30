/**
 * Tests for scripts/validate-data.js with deliberately broken datasets.
 *
 * Each test builds a temporary project folder with the real schemas and
 * reference files (goods, countries, sources), puts one fixture from
 * scripts/__fixtures__/validate-data/ in as the only dataset, runs the
 * validator there and checks its exit code and messages.
 *
 * Usage: npm test
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VALIDATOR = path.join(ROOT, 'scripts', 'validate-data.js');
const FIXTURES = path.join(ROOT, 'scripts', '__fixtures__', 'validate-data');

function runValidator(fixture) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'validate-data-'));
  try {
    const data = path.join(dir, 'public', 'data');
    fs.cpSync(path.join(ROOT, 'public', 'data', 'schemas'), path.join(data, 'schemas'), { recursive: true });
    for (const file of ['goods.json', 'countries.json', 'sources.json']) {
      fs.cpSync(path.join(ROOT, 'public', 'data', 'reference', file), path.join(data, 'reference', file));
    }
    fs.mkdirSync(path.join(data, 'geojson'), { recursive: true });
    fs.copyFileSync(path.join(FIXTURES, `${fixture}.geojson`), path.join(data, 'geojson', `${fixture}.geojson`));

    // Without GITHUB_ACTIONS the validator prints its plain error list (in CI it prints annotations)
    const env = { ...process.env };
    delete env.GITHUB_ACTIONS;
    const result = spawnSync(process.execPath, [VALIDATOR], { cwd: dir, env, encoding: 'utf-8' });
    return { code: result.status, output: `${result.stdout}\n${result.stderr}` };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('a valid dataset passes', () => {
  const { code, output } = runValidator('valid');
  assert.equal(code, 0, output);
  assert.match(output, /3 features, 0 errors, 0 warnings/);
});

test('a feature without an id fails', () => {
  const { code, output } = runValidator('missing-id');
  assert.equal(code, 1);
  assert.match(output, /must have required property 'id'/);
});

test('a duplicate id fails', () => {
  const { code, output } = runValidator('duplicate-id');
  assert.equal(code, 1);
  assert.match(output, /duplicate id "test-port"/);
});

test('a route that starts at an unknown node fails', () => {
  const { code, output } = runValidator('unknown-node');
  assert.equal(code, 1);
  assert.match(output, /from_node_id "test-unknown-node" does not exist/);
});

test('a feature without a source fails', () => {
  const { code, output } = runValidator('missing-source');
  assert.equal(code, 1);
  assert.match(output, /must have required property 'source'/);
});

test('a source without a URL only warns', () => {
  const { code, output } = runValidator('missing-source-url');
  assert.equal(code, 0, output);
  assert.match(output, /feature "test-port" has no source URL/);
  assert.match(output, /0 errors, 1 warnings/);
});

test('a route whose last coordinate misses its end node fails', () => {
  const { code, output } = runValidator('route-off-node');
  assert.equal(code, 1);
  assert.match(output, /to_node_id "test-refinery" does not match the route's last coordinate/);
});

test('a resource outside the goods catalogue fails', () => {
  const { code, output } = runValidator('unknown-resource');
  assert.equal(code, 1);
  assert.match(output, /resource "unobtainium" is not a good/);
});

test('a route whose mode does not match its type fails', () => {
  const { code, output } = runValidator('mode-mismatch');
  assert.equal(code, 1);
  assert.match(output, /mode "sea" does not match type "pipeline"/);
});
