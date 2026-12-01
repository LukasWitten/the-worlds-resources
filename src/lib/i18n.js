/**
 * German version of the site (/de/, SEO plan Phase 4, E10; docs/b4-de-plan.md).
 *
 * - number and money formats for both languages
 * - German country names, slugs and the grammatical cases the templates need
 *   ("aus den USA", "in die Schweiz"); the German templates are written so that
 *   names never take a genitive
 * - localPath(): where an English section path lives in German, falling back to
 *   the English page while a section has no German version yet
 * - UI strings of the shared components (navigation, footer, cite, downloads …)
 */

export const LANGS = ['en', 'de'];
const NBSP = ' ';

/* ---------- Paths ---------- */

/**
 * English section path → German path, for sections that have a German version.
 * A section joins this list in the step that builds it (docs/b4-de-plan.md).
 */
const DE_PATHS = {
  '/': '/de',
  '/countries': '/de/laender',
  '/resources': '/de/rohstoffe',
  '/routes': '/de/routen',
  '/infrastructure': '/de/infrastruktur',
  '/supply-chains': '/de/lieferketten',
  '/methodology': '/de/methodik',
  '/sources': '/de/quellen',
  '/about': '/de/ueber-uns',
  '/stories': '/de/geschichten',
  '/legal': '/de/impressum',
  '/privacy': '/de/datenschutz'
};

/** The page for an English path in the given language (the English page if there is no German one yet). */
export const localPath = (path, lang = 'en') => (lang === 'de' && DE_PATHS[path]) || path;

/** Homepage of a language. */
export const homePath = (lang = 'en') => (lang === 'de' ? '/de' : '/');

/* ---------- Numbers ---------- */

const decimal = (n, digits, lang) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US', { minimumFractionDigits: 0, maximumFractionDigits: digits });

/** Share 0–1 as a percentage: 12%, 4.9%, <0.1% (German: 12 %, 4,9 %, <0,1 %). */
export function share(s, lang = 'en') {
  const p = s * 100;
  const sign = lang === 'de' ? `${NBSP}%` : '%';
  if (p >= 10) return `${Math.round(p)}${sign}`;
  if (p >= 0.1) return `${decimal(Number(p.toFixed(1)), 1, lang)}${sign}`;
  return `<${decimal(0.1, 1, lang)}${sign}`;
}

/** US dollars: $4.6 billion, $120 million (German: 4,6 Mrd. $, 120 Mio. $). */
export function money(value, lang = 'en') {
  const billions = value >= 1e9;
  const amount = billions ? Number((value / 1e9).toFixed(value >= 1e10 ? 0 : 1))
    : value >= 1e6 ? Math.round(value / 1e6) : Math.round(value / 1e3);
  const text = decimal(amount, 1, lang);
  if (lang === 'de') return `${text}${NBSP}${billions ? 'Mrd.' : value >= 1e6 ? 'Mio.' : 'Tsd.'}${NBSP}$`;
  return `$${text} ${billions ? 'billion' : value >= 1e6 ? 'million' : 'thousand'}`;
}

/* ---------- Country names ---------- */

/** Names that read better than the CLDR name (shorter, as used in German media). */
const NAME_OVERRIDES_DE = {
  US: 'USA', HK: 'Hongkong', MO: 'Macau', BN: 'Brunei', CD: 'DR Kongo', CG: 'Republik Kongo',
  MD: 'Moldau', PS: 'Palästinensische Gebiete', CI: 'Elfenbeinküste', CV: 'Kap Verde', TL: 'Osttimor',
  INT: 'Internationale Gewässer'
};

let displayNames;
/** German name of a country (ISO 3166-1 alpha-2), e.g. Deutschland, USA, Vereinigtes Königreich. */
export function countryNameDe(code) {
  if (!code) return '';
  if (NAME_OVERRIDES_DE[code]) return NAME_OVERRIDES_DE[code];
  displayNames ??= new Intl.DisplayNames('de', { type: 'region', fallback: 'code' });
  try {
    return displayNames.of(code);
  } catch {
    return code;
  }
}

/**
 * Names used with the definite article, with nominative and dative.
 * g: grammatical gender (pl = plural). Accusative: masculine "den", otherwise as nominative.
 */
const WITH_ARTICLE_DE = {
  US: { g: 'pl', nom: 'die USA', dat: 'den USA' },
  NL: { g: 'pl', nom: 'die Niederlande', dat: 'den Niederlanden' },
  PH: { g: 'pl', nom: 'die Philippinen', dat: 'den Philippinen' },
  AE: { g: 'pl', nom: 'die Vereinigten Arabischen Emirate', dat: 'den Vereinigten Arabischen Emiraten' },
  BS: { g: 'pl', nom: 'die Bahamas', dat: 'den Bahamas' },
  MV: { g: 'pl', nom: 'die Malediven', dat: 'den Malediven' },
  SB: { g: 'pl', nom: 'die Salomonen', dat: 'den Salomonen' },
  MH: { g: 'pl', nom: 'die Marshallinseln', dat: 'den Marshallinseln' },
  KY: { g: 'pl', nom: 'die Kaimaninseln', dat: 'den Kaimaninseln' },
  VG: { g: 'pl', nom: 'die Britischen Jungferninseln', dat: 'den Britischen Jungferninseln' },
  VI: { g: 'pl', nom: 'die Amerikanischen Jungferninseln', dat: 'den Amerikanischen Jungferninseln' },
  TC: { g: 'pl', nom: 'die Turks- und Caicosinseln', dat: 'den Turks- und Caicosinseln' },
  KM: { g: 'pl', nom: 'die Komoren', dat: 'den Komoren' },
  SC: { g: 'pl', nom: 'die Seychellen', dat: 'den Seychellen' },
  FK: { g: 'pl', nom: 'die Falklandinseln', dat: 'den Falklandinseln' },
  CK: { g: 'pl', nom: 'die Cookinseln', dat: 'den Cookinseln' },
  CC: { g: 'pl', nom: 'die Kokosinseln', dat: 'den Kokosinseln' },
  PN: { g: 'pl', nom: 'die Pitcairninseln', dat: 'den Pitcairninseln' },
  MP: { g: 'pl', nom: 'die Nördlichen Marianen', dat: 'den Nördlichen Marianen' },
  FO: { g: 'pl', nom: 'die Färöer', dat: 'den Färöern' },
  BQ: { g: 'pl', nom: 'die Karibischen Niederlande', dat: 'den Karibischen Niederlanden' },
  PS: { g: 'pl', nom: 'die Palästinensischen Gebiete', dat: 'den Palästinensischen Gebieten' },
  INT: { g: 'pl', nom: 'die internationalen Gewässer', dat: 'den internationalen Gewässern' },
  CH: { g: 'f', nom: 'die Schweiz', dat: 'der Schweiz' },
  TR: { g: 'f', nom: 'die Türkei', dat: 'der Türkei' },
  SK: { g: 'f', nom: 'die Slowakei', dat: 'der Slowakei' },
  MN: { g: 'f', nom: 'die Mongolei', dat: 'der Mongolei' },
  UA: { g: 'f', nom: 'die Ukraine', dat: 'der Ukraine' },
  DO: { g: 'f', nom: 'die Dominikanische Republik', dat: 'der Dominikanischen Republik' },
  CF: { g: 'f', nom: 'die Zentralafrikanische Republik', dat: 'der Zentralafrikanischen Republik' },
  CD: { g: 'f', nom: 'die DR Kongo', dat: 'der DR Kongo' },
  CG: { g: 'f', nom: 'die Republik Kongo', dat: 'der Republik Kongo' },
  CI: { g: 'f', nom: 'die Elfenbeinküste', dat: 'der Elfenbeinküste' },
  IR: { g: 'm', nom: 'der Iran', dat: 'dem Iran' },
  IQ: { g: 'm', nom: 'der Irak', dat: 'dem Irak' },
  LB: { g: 'm', nom: 'der Libanon', dat: 'dem Libanon' },
  SD: { g: 'm', nom: 'der Sudan', dat: 'dem Sudan' },
  SS: { g: 'm', nom: 'der Südsudan', dat: 'dem Südsudan' },
  YE: { g: 'm', nom: 'der Jemen', dat: 'dem Jemen' },
  NE: { g: 'm', nom: 'der Niger', dat: 'dem Niger' },
  TD: { g: 'm', nom: 'der Tschad', dat: 'dem Tschad' },
  SN: { g: 'm', nom: 'der Senegal', dat: 'dem Senegal' },
  VA: { g: 'm', nom: 'der Vatikan', dat: 'dem Vatikan' },
  GB: { g: 'n', nom: 'das Vereinigte Königreich', dat: 'dem Vereinigten Königreich' }
};

const capitalise = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * A country in running German text: case 'nom' (die USA, Deutschland), 'dat' (den USA)
 * or 'acc' (den Iran). start: capitalised at the beginning of a sentence.
 */
export function deCountry(code, grammaticalCase = 'nom', start = false) {
  const entry = WITH_ARTICLE_DE[code];
  let text = countryNameDe(code);
  if (entry) {
    text = grammaticalCase === 'dat' ? entry.dat
      : grammaticalCase === 'acc' && entry.g === 'm' ? entry.nom.replace(/^der /, 'den ')
      : entry.nom;
  }
  return start ? capitalise(text) : text;
}

/** Plural names take plural verbs: "Die USA sind …". */
export const dePlural = (code) => WITH_ARTICLE_DE[code]?.g === 'pl';

/** "aus Deutschland", "aus den USA" */
export const deFrom = (code) => `aus ${deCountry(code, 'dat')}`;

/** Direction: "nach Deutschland", "in die USA", "in den Iran", "ins Vereinigte Königreich" */
export function deTo(code) {
  const entry = WITH_ARTICLE_DE[code];
  if (!entry) return `nach ${countryNameDe(code)}`;
  if (entry.g === 'n') return `ins ${entry.nom.replace(/^das /, '')}`;
  return `in ${deCountry(code, 'acc')}`;
}

/** Location: "in Deutschland", "in den USA", "in der Schweiz", "im Iran" */
export function deIn(code) {
  const entry = WITH_ARTICLE_DE[code];
  if (entry && (entry.g === 'm' || entry.g === 'n')) return `im ${entry.dat.replace(/^dem /, '')}`;
  return `in ${deCountry(code, 'dat')}`;
}

/** URL slug from a German name: Österreich → oesterreich, Côte d’Ivoire → cote-divoire. */
export const slugDe = (name) => name
  .replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue')
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Short German names for page titles, where the full name makes the title too long. */
const SHORT_NAMES_DE = { AE: 'VAE', GB: 'Großbritannien', BA: 'Bosnien-Herzegowina', DO: 'Dominik. Republik', CF: 'Zentralafrika', PG: 'Papua-Neuguinea' };
export const shortNameDe = (code) => SHORT_NAMES_DE[code] || countryNameDe(code);

/** Regions of countries.json (UN M49) in German, for the country index. */
export const REGIONS_DE = { Africa: 'Afrika', Americas: 'Amerika', Asia: 'Asien', Europe: 'Europa', Oceania: 'Ozeanien', Other: 'Sonstige' };

/* ---------- UI strings of the shared components ---------- */

const UI = {
  en: {
    home: 'Home',
    skip: 'Skip to content',
    language: 'Deutsch',
    languageShort: 'DE',
    footerTagline: 'An open map of where resources come from. Code under the MIT License, data under CC BY 4.0.',
    contributors: 'contributors',
    licenceLine: 'Code MIT · Data CC BY 4.0',
    contact: 'Contact',
    legal: 'Legal Notice',
    privacy: 'Privacy',
    openMenu: 'Open menu',
    mainNav: 'Main',
    footerNav: 'Footer',
    breadcrumb: 'Breadcrumb',
    cite: 'Cite this page',
    citeText: 'Text',
    copy: 'Copy',
    dataLabel: 'data',
    sourceLabel: 'source',
    download: 'Download the data',
    share: 'Share this page',
    shareButton: 'Share…',
    copyLink: 'Copy link',
    email: 'E-mail',
    background: 'Background'
  },
  de: {
    home: 'Startseite',
    skip: 'Zum Inhalt springen',
    language: 'English',
    languageShort: 'EN',
    footerTagline: 'Eine offene Karte, woher Rohstoffe kommen. Code unter MIT-Lizenz, Daten unter CC BY 4.0.',
    contributors: 'Mitwirkende',
    licenceLine: 'Code MIT · Daten CC BY 4.0',
    contact: 'Kontakt',
    legal: 'Impressum',
    privacy: 'Datenschutz',
    openMenu: 'Menü öffnen',
    mainNav: 'Hauptmenü',
    footerNav: 'Fußzeile',
    breadcrumb: 'Brotkrümelnavigation',
    cite: 'Diese Seite zitieren',
    citeText: 'Text',
    copy: 'Kopieren',
    dataLabel: 'Daten',
    sourceLabel: 'Quelle',
    download: 'Daten herunterladen',
    share: 'Diese Seite teilen',
    shareButton: 'Teilen…',
    copyLink: 'Link kopieren',
    email: 'E-Mail',
    background: 'Hintergrund'
  }
};

export const ui = (lang = 'en') => UI[lang] || UI.en;
