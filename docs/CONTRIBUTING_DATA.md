# Contributing Data – Nodes, Routes & Texts

Thank you for helping expand **The World’s Resources**.  
This guide explains how to add or edit **visible nodes**, **invisible waypoints**, and **routes** without breaking the map.

---

## 1. Core concepts

| Concept | What it is | Shown on map? |
|--------|------------|----------------|
| **Visible node** | Port, refinery, field, storage, plant, hub | Yes – marker + Inspector |
| **Invisible waypoint** | Bend / sketch point for a route only | No – only shapes the line |
| **Route (edge)** | Pipeline, shipping lane, rail or road corridor | Yes – colored line |
| **Oil field polygon** | Stylized reserve “lake” | Yes – in Oil Fields view |

**Rule:** Every route must start and end on a **visible node** and name both nodes by id
(`from_node_id`, `to_node_id`). A route may also start inside an oil field (`from_node_id` = the field's id).  
Invisible waypoints may only appear **between** start and end.

---

## 2. Where files live

```
public/data/
  geojson/
    germany/          # country-focused infrastructure
      crude_oil.geojson
      natural_gas.geojson
    global/           # intercontinental layers
      copper.geojson
      lithium.geojson
      oil_fields.geojson
      oil_export_corridors.geojson
  reference/
    goods.json        # goods catalogue (valid `resource` values)
    countries.json    # valid ISO alpha-2 `country` codes (generated)
    sources.json      # external statistical datasets
  schemas/
    resource-feature.schema.json
  templates/          # copy-paste examples (visible_node, route_with_waypoints, project)
```

`public/data/` is the **only** place where data lives. It is served unchanged under `/data/` on the website, so there is nothing to copy or keep in sync.

> **Adding a new `.geojson` file?** `scripts/validate-data.js` automatically finds every `.geojson` file in `public/data/geojson/`, **but the map and Astro build only load files listed in [`src/modules/datasets.js`](../src/modules/datasets.js)**. Register any new file there so it shows up on `/map`, the homepage and `/sources`.

Schema reference: `public/data/schemas/resource-feature.schema.json`  
Copy-paste templates: `public/data/templates/`

---

## 3. Visible node template

Use **Point** geometry. Coordinates are `[longitude, latitude]` (GeoJSON order) rounded to **at most 4 decimal places** (about 10 m precision). `country` must be an ISO alpha-2 code from `public/data/reference/countries.json` (e.g. `"DE"`, `"CL"`, `"ZM"`) or `"INT"` for international waters / cross-border corridors.

```json
{
  "type": "Feature",
  "geometry": {
    "type": "Point",
    "coordinates": [8.1402, 53.535]
  },
  "properties": {
    "id": "wilhelmshaven-port",
    "name": "Wilhelmshaven Oil Hub",
    "resource": "crude_oil",
    "category": "node",
    "type": "import_hub",
    "confidence": "documented",
    "status": "operational",
    "country": "DE",
    "operator": "Nord-West Oelleitung GmbH (NWO)",
    "capacity": "approx. 20 million tonnes per year",
    "summary": "One-line summary for tooltips.",
    "description": "Longer explanation for the Inspector.",
    "supply_chain_stage": "import",
    "consumer_products": ["Gasoline", "Diesel", "Jet fuel"],
    "aha_moment": {
      "title": "Short punchy title",
      "explanation": "What is surprising or important?",
      "everyday_impact": "How does this touch daily life?"
    },
    "source": {
      "name": "Organisation or report",
      "year": "2025",
      "url": "https://example.com"
    },
    "visible": true
  }
}
```

### Reliability (`confidence`, required)

| `confidence` | Means |
|---|---|
| `documented` | A primary source (operator, authority) or two independent reliable sources state exactly this |
| `plausible` | One reliable source, or clear indirect evidence |
| `estimated` | Own derivation or assumption; explain it in `description` |

The existing entries were all set to `plausible` when the field was introduced (30.11.2026); raise them to `documented` where the source is primary. Further sources can go into an optional `sources` list (`name`, `url`, `year`, `accessed` as YYYY-MM-DD, `quote`); the single `source` stays required.

### Allowed `type` values (nodes)

| `type` | Use for |
|--------|---------|
| `extraction_site` | Mine, field well cluster, salar, basin label point |
| `power_plant` | Wind farm or other power station |
| `import_hub` | Import port, LNG terminal, landing station |
| `processing_hub` | Refinery, plant, compressor, upgrader, converter station |
| `storage_hub` | Storage cavern / tank farm |
| `transit_point` | Point where shipping routes converge or pass through: sea approach, strait, canal (no extraction or handling there) |
| `oil_field` | Reserved for polygon “lakes” (see oil_fields layer) |

### Allowed `resource` values

`resource` must be the id of a good in the goods catalogue
[`public/data/reference/goods.json`](../public/data/reference/goods.json).
Goods with places on the map today: `crude_oil` · `natural_gas` · `lithium` · `copper` · `electricity`.
The catalogue also lists goods that so far only appear in the trade data:
`iron_ore` · `coal` · `nickel` and the food and spice goods `cocoa` ·
`honey` · `almonds` · `hazelnuts` · `cinnamon` · `cloves` · `nutmeg` · `cardamom` ·
`ginger`. They can be used for new places right away.

The catalogue is the single place for a good's label, colour, icon and HS codes.
To add a new resource, add an entry there first – the map, the filters and the
inspector pick it up automatically. A good shows up in the filters, the resource
view and the legend as soon as at least one place or route uses it. `npm run validate:data`
reports any `resource` value that is not in the catalogue.

### `id` rules

- lowercase
- only `a-z`, `0-9`, `-`, `_`
- unique across the whole project  
  Examples: `export-ras-tanura`, `pipeline-nwo`, `field-ghawar`

---

## 4. Invisible waypoint (route sketch only)

Waypoints are **not** separate Features in the file.  
They are simply **extra coordinates** on a LineString between start and end.

```json
"coordinates": [
  [50.15, 26.65],
  [45.0, 25.0],
  [35.0, 30.0],
  [19.0, 36.0]
]
```

- First coordinate = start **visible** node  
- Last coordinate = end **visible** node  
- Middle coordinates = invisible bends (no marker, no Inspector)

Keep bends minimal (usually 1–3) so routes stay readable.

---

## 5. Route (edge) template

```json
{
  "type": "Feature",
  "geometry": {
    "type": "LineString",
    "coordinates": [
      [8.1402, 53.535],
      [6.995, 50.845]
    ]
  },
  "properties": {
    "id": "pipeline-nwo",
    "name": "Nord-West Oelleitung (NWO Pipeline)",
    "resource": "crude_oil",
    "category": "edge",
    "from_node_id": "wilhelmshaven-port",
    "to_node_id": "refinery-rheinland",
    "type": "pipeline",
    "mode": "pipeline",
    "confidence": "plausible",
    "status": "operational",
    "country": "DE",
    "operator": "NWO",
    "capacity": "",
    "length_km": 400,
    "summary": "Main pipeline from Wilhelmshaven toward the Rhine.",
    "description": "Optional longer text.",
    "flow_direction": "Wilhelmshaven Oil Hub → Shell Rheinland",
    "supply_chain_stage": "transport",
    "consumer_products": ["Refinery feedstock"],
    "aha_moment": {
      "title": "Optional",
      "explanation": "Optional",
      "everyday_impact": "Optional"
    },
    "source": {
      "name": "Source name",
      "year": "2025",
      "url": ""
    }
  }
}
```

### Allowed `type` values (edges)

| `type` | Map style |
|--------|-----------|
| `pipeline` | Amber (oil) / emerald (gas) |
| `shipping_route` | Teal or purple (lithium) |
| `rail_corridor` | Yellow |
| `road_corridor` | Blue (truck transport) |
| `power_line` | Colour of the good, long dashes (high-voltage lines and cables) |

**`mode` is required on routes** and must match the `type`: `pipeline` → `pipeline`, `shipping_route` → `sea`, `rail_corridor` → `rail`, `road_corridor` → `road`, `power_line` → `grid`. (`inland_waterway` and `air` are reserved for later route types.)

**`from_node_id` / `to_node_id` are required.** They must be the ids of existing visible nodes (`from_node_id` may also be an oil field). The first coordinate must lie on the `from_node_id` node (within ~0.08°) or inside that oil field, the last coordinate on the `to_node_id` node. The map uses these ids to color each node's border by its connected routes, so nearby nodes (e.g. two terminals in the same port) can no longer be confused.

---

## 6. Quality checklist before you submit

- [ ] `id` is unique and matches the pattern  
- [ ] `resource`, `category`, `type` and `country` use allowed values  
- [ ] Visible nodes have: `name`, `summary`, `description`, `aha_moment` and `source` (with a working public `url`, no paywall, not Wikipedia as sole source)  
- [ ] Routes have a clear `flow_direction` (A → B)  
- [ ] Route has `from_node_id` / `to_node_id`, and its first / last coordinate sits on those nodes  
- [ ] Coordinates are `[lon, lat]` (not lat, lon) with at most 4 decimal places  
- [ ] If you created a new `.geojson` file, it is registered in `src/modules/datasets.js`  
- [ ] Texts are in **English** (project UI language)  
- [ ] Optional German versions (`summary_de`, `description_de`, `aha_moment_de` …, see `src/content/editorial/README.md`) are reviewed German text, never machine-translated  
- [ ] File is valid JSON (trailing commas break the map)  
- [ ] `npm run validate:data && npm run build && npm run check:seo` passes  

Local check (requires Node.js 22.23+; also runs automatically on every pull request):

```bash
npm install
npm run validate:data
npm run build
npm run check:seo
```

`validate:data` checks the schema (allowed values, `[lon, lat]` ranges, required fields), valid `resource` and `country` codes, unique ids across all files and that every route's `from_node_id` / `to_node_id` exist and match its first / last coordinate. Missing source URLs are reported as warnings. `build` and `check:seo` confirm the Astro pages, `/sources` and `/llms.txt` still build cleanly.

---

## 7. How to propose a change

1. Fork / branch the repository  
2. Add or edit the GeoJSON following this guide (and add any new file to `src/modules/datasets.js`)  
3. Test locally: `npm install`, run `npm run validate:data && npm run build && npm run check:seo`, then `npm run dev` → open `http://localhost:4321/map` → verify markers, routes and supply chains  
4. Open a Pull Request with:
   - what you added (resource + region)
   - data sources used
   - screenshot if possible  

If you cannot use Git, open a [data issue](https://github.com/LukasWitten/the-worlds-resources/issues/new?template=data.yml) and describe the change or paste the JSON feature(s) there.

---

## 8. Writing good “Aha-Moment” texts

Keep them short and concrete:

- **title** – 3–8 words  
- **explanation** – one clear insight  
- **everyday_impact** – one link to daily life (fuel, heating, phones, EVs, …)

Avoid politics; stick to logistics, scale, and consumer connection.

---

## 9. What not to do

- Do not invent precise volumes or coordinates without a source  
- Do not leave routes floating in the ocean without start/end nodes  
- Do not mix multiple resources in one Feature  
- Do not commit API keys or personal data  

---

*Questions? Open an issue with the label `data`. General contribution guide: [CONTRIBUTING.md](../CONTRIBUTING.md).*
