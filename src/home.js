/**
 * Entry point of the homepage: the live hero map. Everything else on the page
 * is static HTML (numbers included, see src/lib/data.js).
 *
 * MapLibre is loaded as a separate chunk, so the text and the rest of the page
 * never wait for it (the headline stays the largest contentful paint).
 */

import { dataService } from './modules/dataService.js';
import { goods } from './modules/goods.js';
import { DATASETS, GOODS_PATH } from './modules/datasets.js';

async function initHero() {
  const [{ heroMap }] = await Promise.all([
    import('./modules/heroMap.js'),
    goods.load(GOODS_PATH),
    ...DATASETS.map(({ id, path }) => dataService.loadDataset(id, path))
  ]);
  heroMap.init('hero-map');
  heroMap.render();
}

initHero();
