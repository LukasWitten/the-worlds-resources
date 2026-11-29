# Launch-Texte (Entwürfe)

Entwürfe für den Launch, **nicht veröffentlicht**. Reihenfolge und Zeitpunkte stehen in [growth-checklist.md](growth-checklist.md), Abschnitt 2.

Regeln für alle Texte:
- Nur Aussagen, die auf der Karte mit Quelle stehen. Keine Zahlen, die die Seite nicht belegt.
- Der Link führt immer auf eine konkrete Kette, nicht auf die Startseite.
- Vor dem Posten prüfen, ob die Kette noch so aussieht wie beschrieben (Daten ändern sich).

Was die Aufhänger belegen (Stand 29.11.2026):
- Die Shell-Raffinerie in Köln-Godorf (`refinery-rheinland`) liefert Kerosin über die RMR-Produktleitung Richtung Frankfurt. Seit 2025 verarbeitet nur noch Godorf Rohöl, nicht mehr Wesseling.
- Ihr Rohöl kommt per Pipeline aus Rotterdam (RRP über Venlo). Dorthin kommt es per Tanker über die Nordsee, laut Karte aus den USA, Kanada und Venezuela.
- Klick auf einen Ort auf der Karte hebt die ganze Kette hervor, flussaufwärts und flussabwärts.

Link für alle Posts: `https://theworldsresources.org/map#map/refinery-rheinland`

---

## 1. LinkedIn (Deutsch)

Am besten mit einem 10 bis 15 Sekunden langen Bildschirmvideo: Klick auf die Raffinerie in Köln-Godorf, die Kette leuchtet auf. Link im Post selbst, nicht im ersten Kommentar.

> Woher kommt eigentlich das Kerosin für den Frankfurter Flughafen?
>
> Ein Teil davon entsteht in der Shell-Raffinerie in Köln-Godorf und fließt durch eine Pipeline bis zum Flughafen. Das Rohöl dafür kommt durch eine Pipeline aus Rotterdam, und dorthin bringen es Tanker aus den USA, Kanada oder Venezuela.
>
> Solche Ketten sieht man im Alltag nicht. Deshalb habe ich eine offene Karte gebaut: The World's Resources. Klick auf eine Raffinerie, einen Hafen oder eine Pipeline, und die ganze Lieferkette leuchtet auf, vom Ölfeld oder der Mine bis zum Werk.
>
> Heute zeigt die Karte Rohöl, Erdgas, Lithium und Kupfer. Jeder Ort und jede Route verweist auf eine öffentliche Quelle: Betreiber, Behörden, Statistikämter. Die Daten stehen unter CC BY 4.0, der Code unter MIT.
>
> Ich freue mich über Korrekturen. Wer eine Pipeline, einen Hafen oder ein Werk besser kennt als die Karte, kann es direkt auf GitHub ergänzen.
>
> 👉 https://theworldsresources.org/map#map/refinery-rheinland
>
> #OpenData #Energie #Lieferketten #Karten

---

## 2. Hacker News „Show HN“ (Englisch)

**Titel** (max. 80 Zeichen):

> Show HN: An open map of resource supply chains – click a refinery to trace it

**Link:** `https://theworldsresources.org/map#map/refinery-rheinland`

**Erster Kommentar** (sofort selbst posten):

> Hi HN, I built this because I wanted to know where the fuel at a German airport actually comes from, and couldn't find a map that showed the whole chain.
>
> The map is a graph of places (oil fields, mines, ports, refineries, storage) and routes (pipelines, sea routes, rail and road corridors). Every route names its start and end node, so clicking any place walks the graph upstream and downstream and highlights the full chain. The link opens Shell's Godorf refinery in Cologne, whose kerosene goes by product pipeline towards Frankfurt Airport; its crude comes by pipeline from Rotterdam.
>
> It covers crude oil, natural gas, lithium and copper so far, starting from Germany. Every entry links to a public source (operators, regulators, EIA, USGS), and a validator in CI checks the schema, unique ids and that each route really starts and ends at its nodes.
>
> Stack: Astro for the static pages, plain JS modules and Leaflet for the map, data as GeoJSON in the repo. Data is CC BY 4.0, code is MIT.
>
> It is far from complete, and I'd especially welcome corrections and missing infrastructure: https://github.com/LukasWitten/the-worlds-resources

---

## 3. Reddit

### r/dataisbeautiful

**Titel:**

> [OC] Where the jet fuel for Frankfurt Airport comes from: one refinery's supply chain, traced on an open map

**Bild:** Screenshot der hervorgehobenen Kette nach Köln-Godorf (nicht die Startseite).

**Pflichtkommentar** (innerhalb einer Stunde):

> **Source:** every place and route links to its public source (operator websites and reports, EIA, USGS, Bundesnetzagentur). Full list: https://theworldsresources.org/sources
>
> **Tools:** hand-curated GeoJSON, Leaflet, Astro; basemap © CARTO, © OpenStreetMap contributors.
>
> **Interactive version:** https://theworldsresources.org/map#map/refinery-rheinland. Click any port, pipeline or refinery to see its whole chain. Data CC BY 4.0, corrections welcome on GitHub.

### r/MapPorn

**Titel:**

> An open map of where oil, gas, lithium and copper come from: click any port, pipeline or refinery to see its whole supply chain

**Link oder Bild:** wie oben. Bei einem Bild den Link im ersten Kommentar nennen.

### r/de, r/germany, r/opensource, r/gis

Vorher die Regeln zur Eigenwerbung des jeweiligen Subreddits lesen. Für r/de den LinkedIn-Text kürzen, ohne Hashtags.

---

## 4. Mastodon und Bluesky

**Englisch** (unter 300 Zeichen für Bluesky):

> Where does the jet fuel for Frankfurt Airport come from? Click the refinery on this open map and the whole supply chain lights up, from the tanker port to the pipeline. Oil, gas, lithium and copper, every entry sourced, data CC BY 4.0.
> https://theworldsresources.org/map#map/refinery-rheinland
> #OpenData #Maps #Energy

**Deutsch:**

> Woher kommt das Kerosin für den Frankfurter Flughafen? Klick auf die Raffinerie in dieser offenen Karte, und die ganze Lieferkette leuchtet auf, vom Tankerhafen bis zur Pipeline. Öl, Gas, Lithium und Kupfer, jeder Eintrag mit Quelle.
> https://theworldsresources.org/map#map/refinery-rheinland
> #OpenData #Karten #Energie

---

## 5. Kurzbeschreibungen (für Verzeichnisse und Newsletter)

- **1 Satz (EN):** An open, interactive map of resource supply chains (oil, gas, lithium, copper): click a place to trace its whole chain, every entry with a public source.
- **awesome-Listen (EN):** `Open map of resource supply chains (oil, gas, lithium, copper) with sourced GeoJSON, CC BY 4.0`
- **Data Is Plural / Maps Mania (EN):** The World's Resources maps where crude oil, natural gas, lithium and copper come from and how they reach refineries and plants, starting from Germany. Every place and route is open GeoJSON with a public source (CC BY 4.0). Example: https://theworldsresources.org/map#map/refinery-rheinland
