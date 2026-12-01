/**
 * Curated supply chains: each has a page at /supply-chains/<slug> (SEO plan B2a),
 * identified by the id of the feature the chain ends at. The ones marked
 * `featured` are also shown on the homepage. (The hero map keeps its own list
 * in heroMap.js.)
 *
 * Title, route and question are curated; everything else on the page comes
 * from the datasets.
 *
 * German pages (/de/lieferketten/<slug>, docs/b4-de-plan.md DE.4): title_de,
 * question_de and route_de are the owner's reviewed German versions (never
 * machine-translated). While title_de or question_de is empty, the German page
 * uses a title built from the data, leaves the question out and is not indexed.
 */
export const SUPPLY_CHAINS = [
  {
    slug: 'jet-fuel-frankfurt-airport',
    id: 'refinery-rheinland',
    title: 'Jet fuel for Frankfurt Airport',
    question: 'How does crude oil from the Americas become kerosene for Frankfurt Airport?',
    route: 'Texas, Venezuela and Canada → Rotterdam → Cologne',
    title_de: '',
    question_de: '',
    route_de: '',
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
    title_de: '',
    question_de: '',
    route_de: '',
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
    title_de: '',
    question_de: '',
    route_de: '',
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
    title_de: '',
    question_de: '',
    route_de: '',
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
    title_de: '',
    question_de: '',
    route_de: '',
    resource: 'Lithium',
    textClass: 'text-purple-300',
    dotClass: 'bg-purple-400',
    featured: false
  }
];

export const FEATURED = SUPPLY_CHAINS.filter(chain => chain.featured);

/** Chains the homepage hero map cycles through, by the id of the feature they end at. */
export const HERO_CHAINS = [
  { id: 'refinery-rheinland', title: 'Jet fuel for Frankfurt Airport', title_de: 'Kerosin für den Flughafen Frankfurt' },
  { id: 'processing-schwarzheide', title: 'Battery materials for electric cars', title_de: 'Batteriematerial für Elektroautos' },
  { id: 'refinery-bayernoil', title: 'Diesel and petrol for Bavaria', title_de: 'Diesel und Benzin für Bayern' }
];

/** Link that opens the chain on the map. */
export const chainHref = (id) => `/map#map/${encodeURIComponent(id)}`;

/** The chain's own page; lang 'de' gives /de/lieferketten/<slug> (same slug). */
export const supplyChainPath = (slug, lang = 'en') => (lang === 'de' ? `/de/lieferketten/${slug}` : `/supply-chains/${slug}`);

/** The German page has the owner's title and question (otherwise it is built from the data and not indexed). */
export const hasGermanText = (chain) => Boolean(chain.title_de && chain.question_de);
