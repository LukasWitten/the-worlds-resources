import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { money, share, countryNameDe, deCountry, deFrom, deTo, deIn, dePlural, slugDe, localPath } from '../src/lib/i18n.js';
import { countriesWithPages, countryPath, countrySlug } from '../src/lib/countries.js';
import { ALTERNATES } from '../src/lib/alternates.js';

const NBSP = ' ';

test('German money and shares use comma decimals and spaced units', () => {
  assert.equal(money(4.6e9, 'de'), `4,6${NBSP}Mrd.${NBSP}$`);
  assert.equal(money(38e9, 'de'), `38${NBSP}Mrd.${NBSP}$`);
  assert.equal(money(1_331e9, 'de'), `1.331${NBSP}Mrd.${NBSP}$`);
  assert.equal(money(120.4e6, 'de'), `120${NBSP}Mio.${NBSP}$`);
  assert.equal(money(350e3, 'de'), `350${NBSP}Tsd.${NBSP}$`);
  assert.equal(share(0.049, 'de'), `4,9${NBSP}%`);
  assert.equal(share(0.68, 'de'), `68${NBSP}%`);
  assert.equal(share(0.05, 'de'), `5${NBSP}%`);
  assert.equal(share(0.0004, 'de'), `<0,1${NBSP}%`);
});

test('English formats stay as on the English pages', () => {
  assert.equal(money(4.6e9), '$4.6 billion');
  assert.equal(money(120e6), '$120 million');
  assert.equal(share(0.049), '4.9%');
  assert.equal(share(0.0004), '<0.1%');
});

test('German country names: CLDR names with shorter overrides', () => {
  assert.equal(countryNameDe('DE'), 'Deutschland');
  assert.equal(countryNameDe('US'), 'USA');
  assert.equal(countryNameDe('HK'), 'Hongkong');
  assert.equal(countryNameDe('GB'), 'Vereinigtes Königreich');
});

test('cases and prepositions follow the article of the name', () => {
  assert.equal(deFrom('DE'), 'aus Deutschland');
  assert.equal(deFrom('US'), 'aus den USA');
  assert.equal(deFrom('CH'), 'aus der Schweiz');
  assert.equal(deFrom('IR'), 'aus dem Iran');
  assert.equal(deFrom('AE'), 'aus den Vereinigten Arabischen Emiraten');
  assert.equal(deTo('DE'), 'nach Deutschland');
  assert.equal(deTo('US'), 'in die USA');
  assert.equal(deTo('CH'), 'in die Schweiz');
  assert.equal(deTo('IR'), 'in den Iran');
  assert.equal(deTo('GB'), 'ins Vereinigte Königreich');
  assert.equal(deIn('IR'), 'im Iran');
  assert.equal(deIn('NL'), 'in den Niederlanden');
  assert.equal(deCountry('US', 'nom', true), 'Die USA');
  assert.equal(deCountry('DE', 'nom', true), 'Deutschland');
  assert.ok(dePlural('US'));
  assert.ok(!dePlural('DE'));
});

test('German slugs transliterate umlauts and drop accents', () => {
  assert.equal(slugDe('Österreich'), 'oesterreich');
  assert.equal(slugDe('Côte d’Ivoire'), 'cote-divoire');
  assert.equal(slugDe('Bosnien und Herzegowina'), 'bosnien-und-herzegowina');
  assert.equal(slugDe('Weißrussland'), 'weissrussland');
});

test('every country page has a unique German path', () => {
  const all = countriesWithPages();
  const slugs = all.map(c => countrySlug(c.code, 'de'));
  assert.equal(new Set(slugs).size, slugs.length);
  for (const slug of slugs) assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.equal(countryPath('DE', 'de'), '/de/laender/deutschland');
  assert.equal(countryPath('US', 'de'), '/de/laender/usa');
});

test('hreflang groups are reciprocal and contain one page per language', () => {
  for (const [path, group] of Object.entries(ALTERNATES)) {
    assert.ok(group.some(a => a.path === path), `${path} is not in its own group`);
    assert.equal(new Set(group.map(a => a.lang)).size, group.length, `${path}: a language twice`);
    for (const a of group) assert.deepEqual(ALTERNATES[a.path], group, `${path} → ${a.path} does not point back`);
  }
  assert.deepEqual(ALTERNATES['/countries/germany'].map(a => a.path), ['/countries/germany', '/de/laender/deutschland']);
});

test('sections without a German version fall back to the English page', () => {
  assert.equal(localPath('/countries', 'de'), '/de/laender');
  assert.equal(localPath('/routes', 'de'), '/routes');
  assert.equal(localPath('/countries', 'en'), '/countries');
});

test('every good in the catalogue has a German label', () => {
  const { goods } = JSON.parse(readFileSync(new URL('../public/data/reference/goods.json', import.meta.url), 'utf-8'));
  for (const [id, good] of Object.entries(goods)) assert.ok(good.label_de, `${id} has no label_de`);
});
