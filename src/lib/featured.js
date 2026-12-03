/**
 * Curated supply chains: each has a page at /supply-chains/<slug> (SEO plan B2a),
 * identified by the id of the feature the chain ends at. The ones marked
 * `featured` are also shown on the homepage. (The hero map keeps its own list
 * in heroMap.js.)
 *
 * Title, route and question are curated; everything else on the page comes
 * from the datasets.
 */
export const SUPPLY_CHAINS = [
  {
    slug: 'jet-fuel-frankfurt-airport',
    id: 'refinery-rheinland',
    title: 'Jet fuel for Frankfurt Airport',
    question: 'How does crude oil from the Americas become kerosene for Frankfurt Airport?',
    route: 'Texas, Venezuela and Canada → Rotterdam → Cologne',
    resource: 'Crude oil',
    textClass: 'text-amber-300',
    dotClass: 'bg-amber-400',
    featured: true
  },
  {
    slug: 'battery-materials-electric-cars',
    id: 'processing-schwarzheide',
    title: 'Battery materials for electric cars',
    question: 'Where does the lithium for battery materials made in Germany come from?',
    route: 'Atacama Desert → Panama Canal → Hamburg → Lusatia',
    resource: 'Lithium',
    textClass: 'text-purple-300',
    dotClass: 'bg-purple-400',
    featured: true
  },
  {
    slug: 'diesel-petrol-bavaria',
    id: 'refinery-bayernoil',
    title: 'Diesel and petrol for Bavaria',
    question: 'How does crude oil from the Persian Gulf reach Bavaria’s refineries?',
    route: 'Persian Gulf → Suez Canal → Trieste → across the Alps',
    resource: 'Crude oil',
    textClass: 'text-amber-300',
    dotClass: 'bg-amber-400',
    featured: true
  },
  {
    slug: 'copper-power-cables-germany',
    id: 'copper-nkt-cologne',
    title: 'Copper for Germany’s power cables',
    question: 'How does copper from Chile and Zambia end up in German power cables?',
    route: 'Chile and Zambia → Panama Canal or Suez → Hamburg → Cologne',
    resource: 'Copper',
    textClass: 'text-orange-300',
    dotClass: 'bg-orange-400',
    featured: false
  },
  {
    slug: 'lithium-australia-china',
    id: 'processing-zhangjiagang-lithium',
    title: 'Lithium from Australia to China',
    question: 'How does Australian spodumene become battery-grade lithium in China?',
    route: 'Western Australia → Shanghai → up the Yangtze to Zhangjiagang',
    resource: 'Lithium',
    textClass: 'text-purple-300',
    dotClass: 'bg-purple-400',
    featured: false
  }
];

export const FEATURED = SUPPLY_CHAINS.filter(chain => chain.featured);

/**
 * The chain a plain /map opens with (the first one on the homepage), so the map
 * starts with one readable story instead of every place at once.
 */
export const START_CHAIN = 'jet-fuel-frankfurt-airport';

/** Curated chain by its slug, or null. */
export const chainBySlug = (slug) => SUPPLY_CHAINS.find(chain => chain.slug === slug) || null;

/** Chains the homepage hero map cycles through, by the id of the feature they end at. */
export const HERO_CHAINS = [
  { id: 'refinery-rheinland', title: 'Jet fuel for Frankfurt Airport' },
  { id: 'processing-schwarzheide', title: 'Battery materials for electric cars' },
  { id: 'refinery-bayernoil', title: 'Diesel and petrol for Bavaria' }
];

/** Link that opens the chain on the map. */
export const chainHref = (id) => `/map#map/${encodeURIComponent(id)}`;

/** The chain's own page. */
export const supplyChainPath = (slug) => `/supply-chains/${slug}`;
