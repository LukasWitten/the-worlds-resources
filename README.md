# The World's Resources

**Where does the fuel in your car, the gas in your heating or the lithium in your phone actually come from?**

The World's Resources is an open-source, interactive map of global resource flows: from the oil field or mine, through pipelines, ports and shipping lanes, to the refinery or plant – and finally to the products we use every day.

🌍 **Live:** [theworldsresources.org](https://www.theworldsresources.org)

![The World's Resources – tanker routes from Texas, Venezuela and Canada to Germany on a dark world map](public/og-image.jpg)

## What you can do

- **Follow a supply chain.** Click a refinery, port, pipeline or oil field and the map highlights its whole chain – where the resource comes from and where it goes. The inspector lists every step; each one is clickable.
- **Find the "aha moment".** Every place explains why it matters in everyday life: the jet fuel for Frankfurt Airport, the lithium for EV batteries, the gas for your heating.
- **Focus on one resource or country.** Show only lithium, or everything that touches Chile, and see the country's supply corridors (e.g. Chile → Germany).
- **Share what you see.** Every node, route and view has its own link, e.g. [`/map#map/refinery-schwedt`](https://www.theworldsresources.org/map#map/refinery-schwedt) or [`/map#map?view=good&good=lithium&country=CL`](https://www.theworldsresources.org/map#map?view=good&good=lithium&country=CL).
- **Check the sources.** Every feature names its source and links to it.

### Current coverage

| Resource | Coverage |
|----------|----------|
| 🛢️ Crude oil | German import ports (Wilhelmshaven, Rostock, Brunsbüttel, plus Rotterdam and Trieste), domestic extraction (Mittelplate), major pipelines (NWO, NDO, RRP, MVL, Rostock–Schwedt, TAL, RDO) and refineries; tanker routes from the Gulf, Venezuela, the US and Canada; eight of the world's largest oil fields |
| 🔥 Natural gas & LNG | German LNG terminals (Wilhelmshaven, Brunsbüttel, Mukran), Norwegian landing hubs (Dornum, Emden), underground storage (Rehden, Etzel) and main transmission pipelines (NETRA, EUGAL, MEGAL, NEL, MIDAL, OAL, WAL, ETL 180) |
| 🔋 Lithium | Salar de Atacama (Chile) and Salar de Olaroz (Argentina) → Antofagasta → Panama Canal → Hamburg → BASF Schwarzheide; Greenbushes (Western Australia) → Bunbury → Yangtze Estuary → Zhangjiagang (China) |
| 🟠 Copper | Escondida (Chile) → Puerto Coloso and Kansanshi (Zambia) → Dar es Salaam → Port of Hamburg → Aurubis Hamburg → cable and transformer plants (Cologne, Nuremberg) |

The project started with Germany as a proof of concept. More resources (electricity, hydrogen, iron ore …) and regions are welcome – see below.

## Contributing

Contributions of all sizes are welcome – no coding needed for most of them:

- **Data:** add a missing pipeline, port or refinery, connect a place to its supply chain, fix a coordinate or add a source.
- **Code:** fix a bug, improve accessibility or mobile layout, build new features.
- **Review:** check facts and sources, report anything that looks wrong.

👉 Start with **[CONTRIBUTING.md](CONTRIBUTING.md)**, and look for issues labelled [`good first issue`](https://github.com/LukasWitten/the-worlds-resources/labels/good%20first%20issue).

## Run it locally

Requires Node.js 22.23 or newer.

```bash
npm install
npm run dev
```

Then open the address shown in the terminal (usually `http://localhost:4321`).

| Command | What it does |
|---------|--------------|
| `npm run dev` | Development server with hot reload |
| `npm run validate:data` | Checks all data: GeoJSON (schema, unique ids, route endpoints), catalogues and the generated trade files (schemas, codes, sums) |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serves the build with the same security headers as the live site |
| `npm run check:seo` | Checks the built pages without JavaScript: titles, descriptions, canonicals, JSON-LD, links, sitemap, robots.txt, llms.txt |
| `npm run check:lighthouse` | Lighthouse budget for the main pages (needs `npm run preview` running and Chrome) |
| `npm run data:countries` | Rebuilds `public/data/reference/countries.json` (needs the raw data, see below) |
| `npm run data:trade` | Rebuilds `public/data/trade/` from CEPII BACI (needs the raw data, see below) |
| `npm run data:eia` | Rebuilds `public/data/production/eia-international.json` from the EIA bulk file (needs the raw data, see below) |
| `npm run render:story` | Renders story slides (SVG/PNG) from a `*.twr.json` file (needs Natural Earth raw data; optional Chrome for PNG) |

### Rebuilding the data

The trade data in `public/data/trade/`, the production tables in
`public/data/production/` and the country list are generated and committed, so
you only need this to update them. Download the raw files into `data-raw/`
(ignored by git):

- `data-raw/baci/BACI_HS17_V202601.zip` from [CEPII BACI](https://www.cepii.fr/CEPII/en/bdd_modele/bdd_modele_item.asp?id=37) (about 800 MB, Etalab 2.0)
- `data-raw/naturalearth/ne_50m_admin_0_countries.zip` from [Natural Earth](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/), unzipped in the same folder
- `data-raw/eia/INTL.zip` from the [U.S. EIA bulk download](https://www.eia.gov/opendata/bulk/INTL.zip) (about 25 MB, public domain): production of crude oil, natural gas and coal
- `data-raw/usgs/mcs2026.pdf`, the [USGS Mineral Commodity Summaries 2026](https://doi.org/10.3133/mcs2026) (public domain). The tables in `public/data/production/usgs-mcs-2026.json` are transcribed from it by hand (page numbers are in the file); `npm run validate:data` checks the sums.

Then run `npm run data:countries`, `npm run data:trade`, `npm run data:eia` and `npm run validate:data`.
Which goods are included comes from the HS codes in `public/data/reference/goods.json`.

## How it works

- **Astro** (static site generator, using **Vite** under the hood) builds the HTML pages (English in `src/pages/`, German legal/privacy pages in `src/pages/de/`), sitemap and `/llms.txt` directly from the data. Interactive map views use **Vanilla JavaScript** (ES modules) without a client-side UI framework.
- **MapLibre GL** for the maps (WebGL; basemap tiles from CARTO), **Tailwind CSS** for styling. Everything is bundled – no scripts or styles from third-party CDNs.
- **Data as GeoJSON** in `public/data/geojson/`, registered in `src/modules/datasets.js`, served as static files and validated against JSON schemas in `public/data/schemas/`.
- **Trade data as pre-computed JSON** (`public/data/trade/<year>/`), split by good and by country so a view loads only the few KB it needs.
- **Routes reference their start and end node** (`from_node_id` / `to_node_id`), so all datasets together form a graph. The supply-chain view walks that graph.
- **Hosting** on Vercel; security headers (including a Content-Security-Policy) live in `vercel.json` and are reused by `npm run preview` via `astro.config.mjs`.
- **CI** (GitHub Actions, `.github/workflows/ci.yml`) validates the data, builds the site and runs the SEO and Lighthouse checks on every pull request and push to `main`.

### Project structure

```
├── public/
│   ├── data/                        # The only data source, served as-is under /data/
│   │   ├── reference/
│   │   │   ├── goods.json           # Goods catalogue: label, colour, icon, HS codes per good
│   │   │   ├── countries.json       # Countries: ISO codes, region, marker position (generated)
│   │   │   └── sources.json         # External datasets the generated files come from
│   │   ├── trade/<year>/            # Trade flows and country profiles from CEPII BACI (generated)
│   │   ├── geojson/
│   │   │   ├── germany/             # crude_oil, natural_gas
│   │   │   └── global/              # copper, lithium, oil_fields, oil_export_corridors
│   │   ├── stories/                 # Story project files (*.twr.json)
│   │   ├── schemas/                 # JSON schemas for features, catalogues, projects and trade files
│   │   ├── templates/               # Copy-paste examples for nodes, routes and projects
│   │   └── LICENSE.md               # CC BY 4.0
│   └── favicon.svg, og-image.jpg, robots.txt …
├── src/
│   ├── pages/                       # Astro pages: index, map, methodology, sources, about, legal, privacy, 404, llms.txt.js
│   │   └── de/                      # German legal pages: impressum.astro, datenschutz.astro
│   ├── layouts/, components/        # Page shell: meta tags, structured data, navigation, footer
│   ├── lib/                         # Build-time helpers (site constants, featured chains, numbers from the data)
│   ├── app.js                       # Map page (/map): startup and URL state (#map/<id>?view=…)
│   ├── home.js                      # Homepage: live hero map
│   ├── scripts/site.js              # Every page: mobile menu, page-view statistics
│   ├── modules/
│   │   ├── datasets.js              # Central list of curated GeoJSON datasets loaded by the app and build
│   │   ├── dataService.js           # Loading and filtering the datasets, flow API (exportsOf, importsOf, flowsOf)
│   │   ├── trade.js                 # Trade data, loaded file by file on demand
│   │   ├── mapState.js              # Central map state (view, resource, country, open feature) ↔ URL
│   │   ├── goods.js                 # Goods catalogue (labels, colours, icons)
│   │   ├── supplyChain.js           # Graph of nodes and routes, upstream/downstream chains, corridors
│   │   ├── map.js                   # MapLibre map, markers, routes, chain highlight
│   │   ├── story*.js                # Stories: timeline, scenes, presentation mode, PNG export
│   │   ├── heroMap.js               # Non-interactive live preview map on the homepage
│   │   ├── inspector.js             # Detail drawer, aha moment, supply-chain timeline
│   │   ├── ui.js                    # Map page UI: sidebar, search, filters, legend, dialogs
│   │   ├── colors.js                # Shared route colors
│   │   └── html.js                  # Escaping of data values (XSS protection)
│   └── styles/main.css
├── scripts/
│   ├── validate-data.js             # Data validator used locally and in CI
│   ├── check-seo.js                 # Static HTML, sitemap, robots.txt and llms.txt checks
│   ├── check-lighthouse.js          # Lighthouse budget check against `npm run preview`
│   ├── pipeline/                    # build-countries.js, build-trade.js (raw data → public/data/)
│   └── render/                      # render-story.js (renders SVG/PNG slides from *.twr.json)
├── docs/
│   ├── CONTRIBUTING_DATA.md         # Full guide to the data format
│   ├── PROJECT_SPECIFICATIONS.md    # Vision and concept
│   ├── MINI_EDITOR_PLAN.md          # Plan for an in-browser route editor
│   └── seo-geo-plan.md …            # Strategy and architecture notes
├── astro.config.mjs                 # Static site build (Astro) and preview security headers
└── vercel.json                      # Build settings, redirects and security headers
```

## License

- **Code:** [MIT](LICENSE)
- **Data** (`public/data/geojson/`): [CC BY 4.0](public/data/LICENSE.md)

Suggested attribution when you reuse the data:
"Data: © The World's Resources contributors (theworldsresources.org), CC BY 4.0"

Basemap © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, © [CARTO](https://carto.com/).
