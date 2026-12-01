# A2a: Umstieg von Leaflet auf MapLibre GL

Stand: 30.11.2026 · Status: **✅ Umgesetzt (30.11.2026), Option A.** Beide Karten laufen auf MapLibre, Leaflet ist entfernt. Nächster Schritt laut Roadmap: A2 (Export-Ansicht). Grundlage: [vision-assessment.md](vision-assessment.md) W2/W3, Entscheidungen F4 (MapLibre vor der Export-Ansicht) und F5 (CARTO bleibt auf der Live-Karte, eigener Basemap zuerst für Export und offline).

## 1. Warum jetzt

Die Export-Ansicht (A2) bringt bis zu 200 Ländermarker und Hunderte Bögen. Als WebGL-Ebenen sind sie schnell und lassen sich später ohne Umbau als Bild und Video exportieren (C1, C3). In Leaflet gebaut, müssten A2 und A3 später neu geschrieben werden.

## 2. Was es heute gibt

| Teil | Leaflet heute | Umfang |
|---|---|---|
| `src/modules/map.js` | Rasterkacheln (CARTO `dark_all`, Esri als Ausweich), Knoten als `divIcon` mit Emoji, Puls und mehrfarbigem Rand, Routen als `polyline` mit CSS-Glow, Ölfelder als Polygone, Tooltips, Hervorhebung der Kette, `fitBounds`/`flyTo` | ca. 500 Zeilen, 12 Leaflet-Aufrufe |
| `src/modules/heroMap.js` | Startseiten-Karte, lädt nach dem Text | 7 Aufrufe |
| `src/modules/inspector.js` | nur `L.DomEvent` gegen Durchklicken | 3 Aufrufe, einfach zu ersetzen |
| `src/styles/main.css` | Leaflet-CSS, Tooltip- und Glow-Stile | – |
| `vercel.json` (CSP) | `img-src` für CARTO und Esri | – |

## 3. Vorgehen in Schritten (je ein PR)

1. **Gerüst:** `maplibre-gl` per npm, Karte mit **demselben Basemap wie heute** (Abschnitt 5), CSP um `worker-src blob:` und `connect-src` für die Kachel-Hosts erweitern. Kamera-Funktionen (`fitFeatures`, `focusFeature`, `focusOilFields`, `focusGermany`) übertragen. Ziel: leere Karte, die sich wie heute verhält.
2. **Routen und Ölfelder als Ebenen:** eine GeoJSON-Quelle für alle sichtbaren Features; Linien mit datengetriebener Farbe (`getEdgeColor` bleibt die eine Quelle der Farben), Glow als zweite, breitere und weichgezeichnete Linie darunter; Linienart je `type` (gestrichelt für Seewege und Strom). Ölfelder als `fill`- und `line`-Ebene.
3. **Knoten:** zunächst als HTML-Marker (`maplibregl.Marker` mit demselben DOM wie heute: Emoji, Puls, mehrfarbiger Rand), damit sich das Aussehen nicht ändert. Bei ca. 70 Knoten ist das schnell genug. Für die 200 Ländermarker von A2 kommen später Symbol-Ebenen.
4. **Interaktion:** Klick öffnet den Inspector, Hover-Tooltips als `Popup` mit den heutigen Stilen, Hervorhebung der Kette über Ausdrücke auf `feature-state` (gedimmt / hervorgehoben) statt CSS-Klassen. `frameAt()` aus `src/modules/story.js` steuert später, was sichtbar ist (W7).
5. **Startseiten-Karte** (`heroMap.js`) umstellen, LCP prüfen: Das statische Bild bleibt LCP, MapLibre lädt erst bei Sichtbarkeit.
6. **Aufräumen:** Leaflet und sein CSS entfernen, CONTRIBUTING und README anpassen, Lighthouse-Budget für `/map` prüfen.

Jeder Schritt wird im Browser gegen die heutige Karte verglichen (Desktop und 375 × 812), mit Screenshots im PR.

## 4. Risiken

- **Größe:** MapLibre ist deutlich größer als Leaflet (Richtwert 200 KB gzip). Es lädt nur auf `/map` und bei Sichtbarkeit der Startseiten-Karte.
- **WebGL fehlt** (alte Geräte, manche Firmen-Rechner): Hinweis mit Link auf die statischen Seiten (Länder, Rohstoffe, Lieferketten), die alles ohne Karte zeigen.
- **CARTO-Bedingungen:** gelten weiter (E15, nicht-kommerziell, 5 Mio. Anfragen im Monat). Vektorkacheln zählen anders als Rasterkacheln; die Nutzung im CARTO-Konto nach dem Umstieg beobachten.
- **Glow-Effekt:** CSS-`drop-shadow` gibt es in WebGL nicht; die zweite weichgezeichnete Linie sieht ähnlich, aber nicht gleich aus.

## 5. Offene Entscheidung: welcher Basemap im ersten Schritt?

| Option | Was | Für | Gegen |
|---|---|---|---|
| **A: CARTO-Rasterkacheln in MapLibre** (Empfehlung) | MapLibre zeigt dieselben `dark_all`-Kacheln wie heute | Aussehen identisch, kein neuer Endpunkt, CARTO-Schlüssel und Esri-Ausweich funktionieren weiter; nur eine Sache ändert sich | Beschriftung unscharf beim Zoomen zwischen Stufen, kein eigener Stil |
| B: CARTO-Vektorstil (`dark-matter-gl-style`) | wie im Plan W2 vorgesehen | scharfe Schrift, Stil anpassbar | neues Aussehen, neue Hosts in der CSP, Schlüssel-Frage bei Vektorkacheln ungeklärt |
| C: eigener Basemap (Protomaps/PMTiles) | selbst gehostet | keine Drittanbieter, Stil frei, offline | laut F5 erst für Export und offline; mehr Arbeit |

Empfehlung: **A** im ersten Schritt, **B** danach als eigener kleiner PR nach einem Bildvergleich. Mit MapLibre ist der Wechsel nur ein anderer `style`.

## 6. Aufwand

5–7 Personentage laut Roadmap, verteilt auf die sechs PRs aus Abschnitt 3.

## 7. Umsetzung Schritte 1–4 (30.11.2026)

- `src/modules/map.js` auf MapLibre GL 5 (CSP-Build: Worker als eigene Datei, `worker-src 'self' blob:`). Öffentliche Schnittstelle unverändert, `app.js` und `ui.js` brauchten keine Änderung.
- `src/modules/basemap.js`: Anbieter, CARTO-Schlüssel, Kachel-URLs und Quellenangabe für beide Karten.
- Strecken: eine Ebene je Typ mit eigenem Strichmuster, darunter eine weichgezeichnete Glow-Linie, darüber eine unsichtbare breite Linie für Maus und Finger. Die Striche fließen, berechnet aus der Zeit (`src/modules/mapStyle.js`, W7). Die Phase rastet auf 16 Stufen ein: MapLibre legt jedes Strichmuster in einem begrenzten Atlas ab, endlos neue Muster führten zu Fehlern.
- Orte: HTML-Marker mit dem bisherigen Aussehen. Kettenhervorhebung über `feature-state` (Strecken, Ölfelder) und CSS-Klassen (Marker).
- CSP: `connect-src` für CARTO und Esri (MapLibre lädt Kacheln per `fetch`), `img-src blob:`, `worker-src 'self' blob:`.
- Zoomstufen eine niedriger als in Leaflet (512-px-Welt); Ausschnitt beim Start im Bildvergleich gleich.

## 8. Umsetzung Schritte 5–6 (30.11.2026)

- Startseiten-Karte (`src/modules/heroMap.js`) auf MapLibre: alle Features schwach, die gezeigte Kette darüber über Ebenen-Filter, ihre Striche fließen aus der Zeit. MapLibre wird auf der Startseite per dynamischem Import nachgeladen (`src/home.js`), der Text wartet nicht darauf.
- Gemeinsames Setup in `src/modules/maplibre.js` (CSP-Build, Worker-Datei, CSS).
- Gefunden: Das MapLibre-CSS setzt `position: relative` auf den Kartencontainer und hob das `lg:absolute` der Startseite auf (Karte 0 px hoch). Der Container steckt jetzt in einem Wrapper mit den Layout-Klassen.
- Leaflet und sein CSS entfernt; Container der Kartenseite heißt `#map-canvas`. Das Leaflet-CSS lud vorher auf jeder Seite mit, das MapLibre-CSS lädt nur auf Start- und Kartenseite (10 KB gzip).

## 9. Update auf MapLibre GL 6 (01.12.2026)

Anlass: `npm audit` meldete GHSA-jrc7-96c5-q579 (kritisch, XSS im Sanitizer `DOM.sanitize()`, betrifft `maplibre-gl` ≤ 6.4.0). Update von 5.24 auf 6.20.

- Version 6 liefert nur noch ein ES-Modul (`maplibre-gl.mjs`) und einen eigenständigen Modul-Worker (`dist/maplibre-gl-worker.mjs`). Den CSP-Build und den Default-Export gibt es nicht mehr. `src/modules/maplibre.js` importiert jetzt `* as maplibregl` und setzt den Worker per `setWorkerUrl()` als eigene Datei aus unserem Origin. Die anderen Module importieren weiter von dort und blieben unverändert.
- CSP: `worker-src 'self'` statt `'self' blob:`. Der Worker kommt aus dem eigenen Origin, `blob:` braucht MapLibre 6 nur für Worker von fremden Hosts.
- PNG-Export (`storyExport.js`): `preserveDrawingBuffer` steht seit MapLibre 5 unter `canvasContextAttributes`. Die Option auf oberster Ebene wurde ignoriert. Der Export lief trotzdem, weil er direkt nach `idle` zeichnet. Jetzt steht sie an der richtigen Stelle.
- Geprüft, unverändert: `setTransformConstrain` (Handy-Modus mit Sheet), `feature-state`, HTML-Marker, `Popup.setHTML`, `queryRenderedFeatures`, `pixelRatio`, `renderWorldCopies`. Die übrigen Breaking Changes von 6.0 (Events als Klassen, `styleimagemissing`, `map.transform`, zweiter Parameter von `GeoJSONSource.setData`, WebGL 2 nötig) betreffen den Code nicht.
