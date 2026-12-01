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
