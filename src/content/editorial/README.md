# Redaktionelle Einordnung

Hier liegen die Texte für den Abschnitt **„Background“** auf Länder- und Rohstoffseiten (SEO-Plan, Abschnitt 4 und E14). Die Zahlen, Tabellen und Vorlagensätze kommen aus den Daten; diese Dateien enthalten nur den Kontext, den ein Mensch schreibt und prüft.

## Datei anlegen

1. `_template.md` kopieren nach
   - `countries/<slug>.md` für `/countries/<slug>` (z. B. `countries/germany.md`)
   - `resources/<slug>.md` für `/resources/<slug>` (z. B. `resources/lithium.md`)
2. Frontmatter ausfüllen: `author` und mindestens eine Quelle (`sources`, mit `title` und `url`).
3. Text auf Englisch darunter schreiben, 2–4 Absätze. Zwischenüberschriften ab `###`.
4. `npm run dev` und die Seite öffnen: Der Text steht vor „About these figures“, mit dem Hinweis „Draft, not reviewed“.

## Veröffentlichen

Ein Text erscheint im Build (und damit live) erst, wenn **beide** Felder gesetzt sind:

```yaml
reviewed_by: Name
reviewed_at: 2026-12-01
```

Ohne sie zeigt nur der Dev-Server den Text. Eine Datei, deren Slug zu keiner Seite passt, lässt den Build mit einer Fehlermeldung abbrechen. Fehlende Pflichtfelder ebenso.

## Regeln

- Keine Zahlen aus den Tabellen wiederholen: Die stehen schon auf der Seite und ändern sich mit jedem Datenstand.
- Jede Aussage, die nicht allgemein bekannt ist, braucht eine Quelle in `sources`.

## Deutsche Fassung

Die deutschen Seiten (`/de/laender/…`, später `/de/rohstoffe/…`) zeigen den Abschnitt **„Hintergrund“** nur, wenn eine geprüfte deutsche Fassung vorliegt (E10, keine Maschinenübersetzung).

- Datei: `de/countries/<englischer-slug>.md` bzw. `de/resources/<englischer-slug>.md`, also mit dem **englischen** Slug (z. B. `de/countries/germany.md` für `/de/laender/deutschland`).
- Gleiche Pflichtfelder wie oben; veröffentlicht wird ebenfalls erst mit `reviewed_by` und `reviewed_at`.
- Ohne deutsche Datei fehlt der Abschnitt auf der deutschen Seite, auch wenn es den englischen Text gibt.

## Deutsche Texte für Orte und Lieferketten

Die Seiten `/de/infrastruktur/<id>` und `/de/lieferketten/<slug>` (DE.4) bauen Eckdaten, Lieferkette, Karte und Quellen aus den Daten. Die Texte kommen nicht aus Markdown-Dateien, sondern aus optionalen deutschen Feldern direkt neben den englischen. Sie sind geprüfter Text des Eigentümers, keine Maschinenübersetzung.

**Orte und Routen** (GeoJSON unter `public/data/geojson/…`, Liste in `GERMAN_FIELDS` in `src/lib/infrastructure.js`):

| Feld | Deutsche Fassung von | Auf der Seite |
|---|---|---|
| `name_de` | `name` | Überschrift, Links (sonst der englische oder örtliche Name) |
| `summary_de` | `summary` | Einleitung, Beschreibung im Suchergebnis, Einbettung |
| `description_de` | `description` | Abschnitt „Beschreibung“ |
| `aha_moment_de` (`title`, `explanation`, `everyday_impact`) | `aha_moment` | eigener Abschnitt, „Im Alltag:“ |
| `consumer_products_de` | `consumer_products` | „Was daraus wird“ |
| `capacity_de`, `region_de`, `flow_direction_de` | `capacity`, `region`, `flow_direction` | Eckdaten |

Fehlt ein Feld, fehlt der Abschnitt bzw. die Zeile. Die Seite wird erst indexiert (und mit der englischen Seite per hreflang verbunden), wenn `summary_de`, `description_de` und `aha_moment_de` zusammen mindestens 40 Wörter haben, wie auf Englisch. Bis dahin verweist sie auf die englische Seite.

**Kuratierte Lieferketten** (`src/lib/featured.js`): `title_de`, `question_de` und `route_de`. Ohne `title_de` steht ein Titel aus den Daten da („Lieferkette Rohöl: Shell Rheinland“); erst mit `title_de` und `question_de` wird die Seite indexiert. Die Kurzbeschreibung jedes Schritts ist `summary_de` des jeweiligen Orts.
