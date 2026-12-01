import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isReviewed, isVisible, splitId, insightPath, insightsIndexPath, insightErrors,
  insightAlternates, articleJsonLd, publishedInsightPages
} from '../src/lib/insightRules.js';

const SITE = 'https://www.theworldsresources.org';
const reviewed = { reviewed_by: 'B', reviewed_at: new Date('2026-12-01') };

test('only reviewed insights are published; drafts only on the dev server', () => {
  assert.equal(isReviewed(reviewed), true);
  assert.equal(isReviewed({ reviewed_by: 'B' }), false);
  assert.equal(isReviewed({ reviewed_at: new Date() }), false);
  assert.equal(isVisible({}, false), false);
  assert.equal(isVisible({}, true), true);
  assert.equal(isVisible(reviewed, false), true);
});

test('ids, paths and languages', () => {
  assert.deepEqual(splitId('lithium-in-batteries'), { slug: 'lithium-in-batteries', lang: 'en' });
  assert.deepEqual(splitId('lithium-in-batteries.de'), { slug: 'lithium-in-batteries', lang: 'de' });
  assert.equal(insightPath('x'), '/insights/x');
  assert.equal(insightPath('x', 'de'), '/de/einblicke/x');
  assert.equal(insightsIndexPath('de'), '/de/einblicke');
});

test('a translation needs its English original; file names must be slugs', () => {
  assert.deepEqual(insightErrors([{ id: 'a' }, { id: 'a.de' }]), []);
  assert.match(insightErrors([{ id: 'b.de' }])[0], /needs the English original .*b\.mdx/);
  assert.match(insightErrors([{ id: 'Bad_Name' }])[0], /lowercase words/);
  assert.match(insightErrors([{ id: 'a' }, { id: 'a.fr' }])[0], /unknown language "fr"/);
});

test('hreflang pairs only for versions shown in this build', () => {
  const entries = [{ id: 'a', data: reviewed }, { id: 'a.de', data: {} }];
  assert.deepEqual(insightAlternates('a', entries), []);
  assert.deepEqual(insightAlternates('a', entries, true), [
    { lang: 'en', path: '/insights/a' }, { lang: 'de', path: '/de/einblicke/a' }
  ]);
  entries[1].data = reviewed;
  assert.equal(insightAlternates('a', entries).length, 2);
});

test('Article JSON-LD: author, dates, image, citations, translation', () => {
  const data = {
    title: 'T', description: 'D', author: 'Jane Doe', ...reviewed,
    updated_at: new Date('2026-12-10'),
    sources: [{ title: 'S', url: 'https://example.org/s' }]
  };
  const a = articleJsonLd({ data, slug: 'a', lang: 'de', site: SITE, image: '/og-image.jpg?v=2', original: 'en' });
  assert.equal(a['@type'], 'Article');
  assert.equal(a.url, `${SITE}/de/einblicke/a`);
  assert.equal(a.mainEntityOfPage, a.url);
  assert.equal(a.inLanguage, 'de');
  assert.equal(a.image, `${SITE}/og-image.jpg?v=2`);
  assert.equal(a.datePublished, '2026-12-01');
  assert.equal(a.dateModified, '2026-12-10');
  assert.deepEqual(a.author, { '@type': 'Person', name: 'Jane Doe' });
  assert.deepEqual(a.reviewedBy, { '@type': 'Person', name: 'B' });
  assert.deepEqual(a.publisher, { '@id': `${SITE}/#organization` });
  assert.deepEqual(a.citation, ['https://example.org/s']);
  assert.deepEqual(a.translationOfWork, { '@id': `${SITE}/insights/a` });

  const own = articleJsonLd({ data: { ...data, published_at: new Date('2026-11-30'), updated_at: undefined }, slug: 'a', lang: 'en', site: SITE, image: '/x.png' });
  assert.equal(own.datePublished, '2026-11-30');
  assert.equal(own.dateModified, '2026-11-30');
  assert.equal(own.translationOfWork, undefined);
});

test('sitemap data from the files: published pages only, with lastmod and pairs', () => {
  const pages = publishedInsightPages(new URL('./__fixtures__/insights/', import.meta.url));
  assert.deepEqual(Object.keys(pages).sort(), ['/de/einblicke', '/de/einblicke/pair', '/insights', '/insights/pair']);
  assert.equal(pages['/insights/pair'].lastmod, '2026-12-05');
  assert.equal(pages['/de/einblicke/pair'].lastmod, '2026-12-02');
  assert.deepEqual(pages['/insights/pair'].alternates.map(a => a.path), ['/insights/pair', '/de/einblicke/pair']);
  assert.deepEqual(pages['/insights'].alternates.map(a => a.path), ['/insights', '/de/einblicke']);
  assert.deepEqual(publishedInsightPages(new URL('./__fixtures__/none/', import.meta.url)), {});
});
