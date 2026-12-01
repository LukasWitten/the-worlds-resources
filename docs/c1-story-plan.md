# C1: Story-Engine, Präsentationsmodus und Bild-Export

Stand: 01.12.2026. Grundlage: [vision-assessment.md](vision-assessment.md) 1.2 und 1.3, Weichen W6/W7, Entscheidungen F5 (eigener Basemap zuerst für Export) und F8 (PNG → PPTX → MP4 → GIF); SEO-Plan R2 („Kartenansicht als Bild exportieren“ gehört zu C1).

## Etappen (je ein PR)

| # | Inhalt | Status |
|---|---|---|
| C1.1 | **Abspieler auf der Karte** für kuratierte Stories (Lebkuchen): Bedienfeld mit Titel, Text, Quellen, vor/zurück, Abspielen; Tastatur (← → Esc); Schritt in der URL (`/map#map?story=lebkuchen&step=3`, deutsche Fassung `story=lebkuchen-de`); Knopf „Auf der Karte abspielen“ auf den Story-Seiten | ✅ 01.12.2026 |
| C1.2 | **Auto-Stories abspielen:** Export- und Import-Ansicht (`tradeStory.js`) und die kuratierten Lieferketten (`/supply-chains/*`), jeweils mit Knopf „Als Story abspielen“ | ✅ 01.12.2026: `story=trade` (Knopf „Play as a story“ im Länderpanel der Export- und Import-Ansicht, `tradeScene()` in `tradeStory.js`), `story=chain-<slug>` (Knopf „Play the chain step by step“ auf `/supply-chains/*`, `chainScene()` in `chainStory.js`: je Stufe die Orte mit ihren ausgehenden Routen, Titel und Text aus Namen und Zusammenfassungen der Daten, Quellen aus den Features, zum Schluss die ganze Kette) |
| C1.3 | **PNG-Export** pro Schritt und für die aktuelle Kartenansicht: unsichtbare Karte in fester Größe (16:9, 4:5, 9:16), Natural-Earth-Umrisse statt CARTO (E9, 1.3 Punkt 6), Text, Quelle und `theworldsresources.org` im Bild | ✅ 01.12.2026: `storyExport.js`. Im Story-Panel „Save as image“ (Format wählen, „This step“ als PNG oder „All steps“ als ZIP, eigener kleiner ZIP-Schreiber `zip.js` ohne Kompression). In der Seitenleiste „Save view as image“ (16:9, 4:5, 9:16) für die aktuelle Ansicht: Export-/Import-Ansicht mit dem Ausschnitt aus den Daten, sonst der sichtbare Ausschnitt; Ortsnamen nur bei gewählter Kette bzw. gewähltem Land. Die Ebenen teilen sich Karte und Export (`storyLayers.js`) |
| C1.4 | Abschluss: Doku (CONTRIBUTING, README), Roadmap-Eintrag | ✅ 01.12.2026 (mit C1.3) |

## Aufbau

- `src/modules/story.js` (W7, schon da): `frameAt(story, t)` sagt, was zur Zeit `t` zu sehen ist.
- `src/modules/storyScene.js`: eine **Szene** ist die Story plus alles, was sie zeigen kann (Orte, Routen, Wegpunkte mit Koordinaten und Farbe). `projectScene()` baut sie aus einer Projektdatei, `frameFeatures(scene, frame)` macht daraus GeoJSON. Rein und getestet (`scripts/story-scene.test.js`); der Bild-Export nutzt dieselben Funktionen.
- `src/modules/storyPlayer.js`: Uhr und Bedienfeld. Pro Animationsframe `frameAt` → `frameFeatures` → Karte. Angehalten spielt ein Schrittwechsel nur den Übergang und bleibt dann stehen.
- `src/modules/map.js`: eigene Quelle `story` mit Ebenen über allem; im Story-Modus sind Infrastruktur, Handelsansicht, Marker, Legende und Ansichtschip ausgeblendet, damit das Bild dem Export entspricht. Ortsnamen als HTML-Beschriftung (der Stil hat keine Schriftquelle).
- `src/modules/storyList.js`: Liste der kuratierten Stories, gemeinsam für Seiten und Karte.

## Offen / bewusst später

- Eigener Basemap (W3, Protomaps): für das PNG reichen Natural-Earth-Umrisse; W3 kommt spätestens mit dem Video-Export (C3).
- Story als Einbettung (`/embed/stories/<id>`) und PPTX folgen mit C2.
