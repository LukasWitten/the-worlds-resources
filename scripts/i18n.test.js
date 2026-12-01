import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { money, share, countryNameDe, deCountry, deFrom, deTo, deIn, dePlural, slugDe, localPath } from '../src/lib/i18n.js';
import { countriesWithPages, countryPath, countrySlug } from '../src/lib/countries.js';
import { ALTERNATES } from '../src/lib/alternates.js';
import { RESOURCES, resourcePath, resourceEntry, amount } from '../src/lib/resources.js';
import { allRoutes, routeHref, routeEntry } from '../src/lib/routes.js';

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
  assert.equal(localPath('/map', 'de'), '/map');
  assert.equal(localPath('/editor', 'de'), '/editor');
  assert.equal(localPath('/countries', 'en'), '/countries');
});

test('every good in the catalogue has a German label', () => {
  const { goods } = JSON.parse(readFileSync(new URL('../public/data/reference/goods.json', import.meta.url), 'utf-8'));
  for (const [id, good] of Object.entries(goods)) assert.ok(good.label_de, `${id} has no label_de`);
});

test('every resource has a unique German page and an hreflang pair', () => {
  const slugs = RESOURCES.map(r => r.de.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const r of RESOURCES) {
    assert.match(r.de.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.equal(r.de.slug, slugDe(r.de.name), `${r.slug}: slug does not follow the German name`);
    assert.deepEqual(ALTERNATES[resourcePath(r.slug)].map(a => a.path), [resourcePath(r.slug), resourcePath(r.slug, 'de')]);
  }
  assert.equal(resourcePath('crude-oil', 'de'), '/de/rohstoffe/rohoel');
  assert.equal(localPath('/resources', 'de'), '/de/rohstoffe');
});

test('German resource pages have German notes for every data note they print', () => {
  for (const file of ['usgs-mcs-2026.json', 'eia-international.json']) {
    const { goods } = JSON.parse(readFileSync(new URL(`../public/data/production/${file}`, import.meta.url), 'utf-8'));
    for (const [id, t] of Object.entries(goods)) {
      assert.ok(t.basis_de, `${file} ${id}: no basis_de`);
      assert.equal((t.notes_de || []).length, (t.notes || []).length, `${file} ${id}: notes_de does not match notes`);
    }
  }
  const { goods } = JSON.parse(readFileSync(new URL('../public/data/reference/goods.json', import.meta.url), 'utf-8'));
  for (const [id, good] of Object.entries(goods)) if (good.hs?.note) assert.ok(good.hs.note_de, `${id} has no hs.note_de`);
  const de = resourceEntry('copper', 'de');
  assert.equal(de.production.basis, 'Kupferinhalt');
  assert.equal(de.trade.exporters[0].name, countryNameDe(de.trade.exporters[0].code));
});

test('German production quantities', () => {
  assert.equal(amount(10900, 'kb/d', 'de'), `10,9${NBSP}Mio.${NBSP}Barrel/Tag`);
  assert.equal(amount(4123, 'bcm', 'de'), `4.123${NBSP}Mrd.${NBSP}m³`);
  assert.equal(amount(24000, 'kt', 'de'), `24${NBSP}Mio.${NBSP}t`);
  assert.equal(amount(240000, 't', 'de'), `240.000${NBSP}t`);
  assert.equal(amount(10900, 'kb/d'), '10.9 million b/d');
  assert.equal(amount(240000, 't'), '240,000 t');
});

test('every route has a unique German page and an hreflang pair', () => {
  const routes = allRoutes();
  const slugs = routes.map(r => r.slugDe);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const r of routes) {
    assert.match(r.slugDe, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.deepEqual(ALTERNATES[routeHref(r)].map(a => a.path), [routeHref(r), routeHref(r, 'de')]);
  }
  const r = routes.find(x => x.from === 'NO' && x.to === 'DE' && x.good === 'natural_gas');
  assert.equal(routeHref(r, 'de'), '/de/routen/norwegen-deutschland-erdgas');
  assert.equal(localPath('/routes', 'de'), '/de/routen');
  const e = routeEntry(r.slug, 'de');
  assert.equal(e.toName, 'Deutschland');
  assert.equal(e.toPath, '/de/laender/deutschland');
  assert.ok(e.otherSuppliers.every(x => !x.routePath || x.routePath.startsWith('/de/routen/')));
});

test('German embeds follow the German page paths; ISO redirects cannot hit a page', async () => {
  const { allEmbedsDe, embedPath } = await import('../src/lib/embeds.js');
  const { ogPath } = await import('../src/lib/ogImage.js');
  const embeds = allEmbedsDe();
  const { allInfrastructure } = await import('../src/lib/infrastructure.js');
  const { SUPPLY_CHAINS } = await import('../src/lib/featured.js');
  assert.equal(embeds.length, countriesWithPages().length + RESOURCES.length + allRoutes().length + allInfrastructure().length + SUPPLY_CHAINS.length);
  assert.ok(embeds.some(e => e.kind === 'infrastruktur') && embeds.some(e => e.kind === 'lieferketten'));
  for (const e of embeds.slice(0, 5).concat(embeds.slice(-5))) {
    const card = e.build();
    assert.equal(embedPath(card.path), `/embed/de/${e.kind}/${e.slug}`);
  }
  assert.equal(ogPath('countries', 'germany', 'de'), '/og/de/countries/germany.png');
  // /de/laender/<xx> is an ISO redirect, so no German country slug may have two letters
  for (const c of countriesWithPages()) assert.ok(countrySlug(c.code, 'de').length > 2, c.code);
  const { redirects } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf-8'));
  assert.ok(redirects.some(r => r.source === '/de/laender/de' && r.destination === '/de/laender/deutschland'));
});

test('homepage, methodology, sources and about have German pages', () => {
  for (const [en, de] of [['/', '/de'], ['/methodology', '/de/methodik'], ['/sources', '/de/quellen'], ['/about', '/de/ueber-uns']]) {
    assert.equal(localPath(en, 'de'), de);
    assert.deepEqual(ALTERNATES[en].map(a => a.path), [en, de]);
  }
});

test('every place and route has a German page; only reviewed German text makes it indexable', async () => {
  const { allInfrastructure, infrastructureEntry, infrastructurePath, isIndexable, noindexInfrastructurePaths, GERMAN_FIELDS } = await import('../src/lib/infrastructure.js');
  assert.equal(localPath('/infrastructure', 'de'), '/de/infrastruktur');
  assert.deepEqual(ALTERNATES['/infrastructure'].map(a => a.path), ['/infrastructure', '/de/infrastruktur']);
  const noindex = noindexInfrastructurePaths();
  for (const f of allInfrastructure()) {
    const p = f.properties;
    const de = infrastructurePath(p.id, 'de');
    assert.equal(de, `/de/infrastruktur/${p.id}`);
    // A German page is indexed only with enough German text, and only then paired with the English page
    assert.equal(noindex.has(de), !isIndexable(p, 'de'), p.id);
    assert.equal(Boolean(ALTERNATES[de]), isIndexable(p) && isIndexable(p, 'de'), p.id);
    // A German field needs the English field it translates
    for (const field of GERMAN_FIELDS) if (p[field] !== undefined) assert.ok(p[field.replace(/_de$/, '')] !== undefined, `${p.id}: ${field} without English ${field.replace(/_de$/, '')}`);
  }
  // Without German fields the page prints no English text, only data
  const plain = { ...allInfrastructure().find(f => f.properties.id === 'refinery-rheinland').properties };
  const e = infrastructureEntry('refinery-rheinland', 'de');
  if (!plain.summary_de) assert.equal(e.text.summary, null);
  if (!plain.description_de) assert.equal(e.text.description, null);
  if (!plain.capacity_de) assert.ok(!e.facts.some(([key]) => key === 'capacity'));
  assert.equal(e.facts.find(([key]) => key === 'type')[2], 'Verarbeitungsanlage');
  assert.equal(e.facts.find(([key]) => key === 'country')[2], 'Deutschland');
  assert.ok(e.steps.flatMap(s => s.items).every(i => i.path.startsWith('/de/infrastruktur/')));
  // Minimum content counts the German fields only
  assert.equal(isIndexable({ summary: 'x '.repeat(50) }, 'de'), false);
  assert.equal(isIndexable({ summary_de: 'x '.repeat(25), description_de: 'y '.repeat(20) }, 'de'), true);
});

test('curated supply chains have German pages; without title_de and question_de they are noindex', async () => {
  const { SUPPLY_CHAINS, supplyChainPath, hasGermanText } = await import('../src/lib/featured.js');
  const { supplyChainEntry, chainTitle, noindexInfrastructurePaths } = await import('../src/lib/infrastructure.js');
  assert.equal(localPath('/supply-chains', 'de'), '/de/lieferketten');
  assert.deepEqual(ALTERNATES['/supply-chains'].map(a => a.path), ['/supply-chains', '/de/lieferketten']);
  const noindex = noindexInfrastructurePaths();
  for (const c of SUPPLY_CHAINS) {
    const de = supplyChainPath(c.slug, 'de');
    assert.equal(de, `/de/lieferketten/${c.slug}`);
    const e = supplyChainEntry(c.slug, 'de');
    assert.equal(e.indexable, hasGermanText(c));
    assert.equal(noindex.has(de), !hasGermanText(c));
    assert.equal(Boolean(ALTERNATES[de]), hasGermanText(c));
    // Curated English text never shows up on the German page
    assert.equal(e.question, c.question_de || '');
    assert.equal(e.route, c.route_de || '');
    assert.notEqual(e.title, c.title);
    assert.ok(e.steps.flatMap(s => s.items).every(i => i.path.startsWith('/de/infrastruktur/')));
  }
  const jet = SUPPLY_CHAINS.find(c => c.slug === 'jet-fuel-frankfurt-airport');
  if (!jet.title_de) assert.match(chainTitle(jet, 'de'), /^Lieferkette Rohöl: /);
  assert.equal(chainTitle({ ...jet, title_de: 'Kerosin für Frankfurt' }, 'de'), 'Kerosin für Frankfurt');
});

test('German country, resource and route pages link the German places and chains', async () => {
  const { countryEntry } = await import('../src/lib/countries.js');
  const de = countryEntry('DE', 'de');
  assert.ok(de.chains.length > 0);
  assert.ok(de.chains.every(c => c.path.startsWith('/de/lieferketten/') && !c.route?.includes('→ Cologne')));
  assert.ok(de.infrastructure.every(i => i.path.startsWith('/de/infrastruktur/')));
  const oil = resourceEntry('crude-oil', 'de');
  assert.ok(oil.chains.every(c => c.path.startsWith('/de/lieferketten/')));
  assert.ok(oil.infrastructure.every(i => i.path.startsWith('/de/infrastruktur/')));
  const corridor = allRoutes().find(r => r.corridor);
  const e = routeEntry(corridor.slug, 'de');
  assert.ok(e.corridor.groups.flatMap(g => g.items).every(i => i.path.startsWith('/de/infrastruktur/')));
  assert.ok(e.corridor.chains.every(c => c.path.startsWith('/de/lieferketten/')));
  // English pages are unchanged
  assert.ok(countryEntry('DE').chains.every(c => c.path.startsWith('/supply-chains/') && c.route));
});
