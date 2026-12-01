# B4: Deutsche Fassung unter `/de/`

Stand: 01.12.2026 · Grundlage: [seo-geo-plan.md](seo-geo-plan.md) Phase 4 und Entscheidung **E10** (alle Seiten unter `/de/`, Datenteile aus deutschen Vorlagen, redaktionelle Einordnung nur mit geprüfter Übersetzung, keine Maschinenübersetzung, deutsche Pfade und Slugs, gleiche Mindestinhalt-Schwelle wie Englisch).

## Grundsätze

- **Eigene deutsche Vorlagen statt übersetzter Sätze.** Die deutschen Seiten haben eigene Seitendateien unter `src/pages/de/…`. Sie nutzen dieselben Daten (`countryEntry()` usw.) wie die englischen, aber die Sätze sind auf Deutsch geschrieben und so gebaut, dass Ländernamen nicht dekliniert werden müssen (keine Genitive wie „Deutschlands“). Wo ein Fall nötig ist („aus den USA“, „in die Schweiz“), liefert `src/lib/i18n.js` die Formen aus einer festen Tabelle.
- **Redaktionelle Texte nur geprüft.** Deutsche Einordnungstexte liegen unter `src/content/editorial/de/{countries,resources}/<englischer-slug>.md` und brauchen wie die englischen `reviewed_by` und `reviewed_at`. Ohne geprüften Text fehlt der Abschnitt.
- **Übergang ohne tote Links.** Solange ein Bereich noch keine deutsche Fassung hat, verlinken deutsche Seiten auf die englische Seite. `localPath()` kennt die fertigen Bereiche; mit jedem Schritt kommt einer dazu.
- **hreflang aus einer Liste.** `src/lib/alternates.js` sammelt alle Sprachpaare. Daraus kommen die `<link rel="alternate">` jeder Seite, der Sprachumschalter in der Navigation und die Sitemap. `check:seo` prüft, dass jedes Paar in beide Richtungen besteht und gebaut ist.
- **Daten bleiben englisch.** Downloads (CSV, JSON, GeoJSON) sind dieselben Dateien wie auf den englischen Seiten. Einbettungen kommen erst mit DE.6 auf Deutsch.

## Pfade

| Englisch | Deutsch | Schritt |
|---|---|---|
| `/countries`, `/countries/<slug>` | `/de/laender`, `/de/laender/<deutscher-slug>` | DE.1 |
| `/resources/<slug>` | `/de/rohstoffe/<deutscher-slug>` | DE.2 |
| `/routes/<slug>` | `/de/routen/<deutscher-slug>` | DE.3 |
| `/infrastructure/<id>`, `/supply-chains/<slug>` | `/de/infrastruktur/<id>`, `/de/lieferketten/<slug>` | DE.4 |
| `/`, `/methodology`, `/sources`, `/about` | `/de`, `/de/methodik`, `/de/quellen`, `/de/ueber-uns` | DE.5 |
| `/stories/<id>`, `/legal`, `/privacy` | `/de/geschichten/<id>`, `/de/impressum`, `/de/datenschutz` | gibt es schon |

Deutsche Slugs entstehen aus dem deutschen Namen mit ä → ae, ö → oe, ü → ue, ß → ss (`/de/laender/oesterreich`, `/de/laender/usa`).

## Schritte

| Schritt | Inhalt | Status |
|---|---|---|
| DE.1 | **Grundlage und Länderseiten:** `src/lib/i18n.js` (Zahlen- und Geldformat, deutsche Ländernamen mit Artikeln und Fällen, Slugs, UI-Texte), `label_de` für alle Güter im Katalog, Navigation, Footer, Breadcrumbs und Sprachumschalter auf Deutsch, Bausteine (Zitieren, Downloads, Teilen, Hintergrund) mit `lang`, `alternates.js` mit hreflang für alle Seitenpaare, `/de/laender` und `/de/laender/<slug>`, Prüfungen in `check:seo` und Tests | ✅ 01.12.2026: 140 Länderseiten unter `/de/laender/<slug>` (z. B. `/de/laender/deutschland`, `/de/laender/usa`) und die Übersicht `/de/laender` nach Regionen. Eigene deutsche Vorlagensätze ohne Genitiv; Fälle für Länder mit Artikel („aus den USA“, „in die Schweiz“, „ins Vereinigte Königreich“) aus einer Tabelle in `i18n.js`. Geld als „4,6 Mrd. $“, Anteile als „4,9 %“. Navigation, Footer, Breadcrumbs, Kopier-Rückmeldung, Zitieren, Downloads und Teilen auf Deutsch; Sprachumschalter (EN/DE) in der Navigation, wo es die Seite in der anderen Sprache gibt. `label_de` ist Pflichtfeld im Güterkatalog; die Story-Seiten nutzen es statt ihrer eigenen Liste. Deutsche Hintergrundtexte unter `src/content/editorial/de/…` (README ergänzt). `check:seo` prüft jetzt hreflang (gebaut, Selbstverweis, Rückverweis, x-default, gleiche Paare in der Sitemap). **Bewusst offen:** Lieferketten-Abschnitt fehlt auf den deutschen Länderseiten bis DE.4 (die kuratierten Titel sind englisch); Einbettungscode bis DE.6; `og:image` ist vorerst das englische Bild. |
| DE.2 | `/de/rohstoffe` und `/de/rohstoffe/<slug>` (Förder- und Handelstabellen, USGS- und EIA-Sätze) | ✅ 01.12.2026: 19 Rohstoffseiten unter `/de/rohstoffe/<slug>` (z. B. `/de/rohstoffe/rohoel`, `/de/rohstoffe/seltene-erden`) und die Übersicht `/de/rohstoffe`. Deutsche Namen und Slugs stehen in `RESOURCES` (`src/lib/resources.js`), `resourceEntry(slug, 'de')` liefert deutsche Ländernamen, Infrastrukturtypen und Hinweise. Mengen als „1,5 Mio. t“, „10,9 Mio. Barrel/Tag“, „4.123 Mrd. m³“ (`amount(…, 'de')` in `src/modules/production.js`). Die Datenhinweise sind als Daten übersetzt: `basis_de` und `notes_de` in den Fördertabellen (USGS, EIA; die EIA-Pipeline schreibt `basis_de` mit), `hs.note_de` im Güterkatalog; Tests prüfen, dass zu jedem englischen Hinweis ein deutscher existiert. Die deutschen Länderseiten verlinken jetzt auf die deutschen Rohstoffseiten. Routen, Infrastruktur und Karte verlinken weiter auf Englisch (`hreflang="en"`), Lieferketten fehlen bis DE.4. Nebenbei korrigiert: Die englische Übersicht `/resources` sagte noch, Öl, Gas und Kohle hätten keine Förderzahlen (sie kommen seit A4 aus der EIA); der Satz entsteht jetzt aus den Daten. |
| DE.3 | `/de/routen` und `/de/routen/<slug>` | ⬜ |
| DE.4 | `/de/infrastruktur/<id>` und `/de/lieferketten/<slug>`. Offen: Die Beschreibungen der Orte und die kuratierten Titel der Lieferketten sind englischer Redaktionstext. Ohne deutsche Fassung bleiben viele Infrastrukturseiten unter der Mindestinhalt-Schwelle und bekommen `noindex`. | ⬜ |
| DE.5 | Startseite `/de`, Methodik, Quellen, Über uns. Diese Texte sind keine Einordnungstexte im Sinne von E14, aber Fließtext: Entwurf von Claude, Freigabe durch den Eigentümer vor dem Merge. | ⬜ |
| DE.6 | Feinschliff: deutsche Vorschaubilder (`og:image` mit deutschem Titel), deutsche Einbettungen, `llms.txt`, ISO-Weiterleitungen `/de/laender/<iso>` | ⬜ |
| später | Produktseite `/de/produkte/…` mit A5. Die Karte (`/map`) und der Editor bleiben vorerst englisch; eine deutsche Oberfläche der App ist ein eigener Schritt außerhalb von E10. | – |
