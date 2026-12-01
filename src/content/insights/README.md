# Insights

Artikel unter `/insights/<slug>` (Englisch) und `/de/einblicke/<slug>` (Deutsch), SEO-Plan Abschnitt 8 und Phase 4. Die Texte schreibst du; Code, Seiten und Prüfungen liegen in `src/lib/insights.js`, `src/lib/insightRules.js` und `src/components/InsightPage.astro`.

## Datei anlegen

1. `_template.mdx` kopieren nach `<slug>.mdx`, z. B. `jet-fuel-frankfurt.mdx`. Der Dateiname wird zur URL: nur Kleinbuchstaben, Ziffern und Bindestriche, später nie umbenennen.
2. Frontmatter ausfüllen:
   - `title` (höchstens 110 Zeichen, besser ≤ 60) und `description` (50–155 Zeichen, erscheint in Suchergebnissen und auf `/insights`)
   - `author` (E13: Klarname oder Pseudonym)
   - `sources`: mindestens eine Quelle mit `title` und `url`
   - optional `image` und `image_alt` (Vorschaubild 1200 × 630, PNG oder JPEG unter `public/`); ohne Angabe gilt das Bild der Website
3. Text auf Englisch darunter. Zwischenüberschriften ab `##`.
4. `npm run dev` und `/insights/<slug>` öffnen: Die Seite zeigt den Hinweis „Draft, not reviewed“ und hat `noindex`.

## Karten und Story-Schritte einbetten

Die beiden Komponenten stehen in jedem Artikel ohne `import` zur Verfügung:

```mdx
<MapView page="/resources/lithium" />
<MapView page="/routes/chile-china-lithium" caption="Eigener Satz statt des Kernsatzes der Seite" />
<StoryStep story="lebkuchen" step={3} />
```

- `MapView` zeigt das statische Kartenbild einer Länder-, Rohstoff-, Routen-, Infrastruktur- oder Lieferkettenseite mit Kernsatz, Quelle und Link (dieselbe Karte wie `/embed/…`). `page` ist der Pfad der Seite. Ein Pfad ohne Seite bricht den Build ab.
- `StoryStep` zeigt einen Schritt einer Story wie auf der Story-Seite (Bild, Text, Legende, Quellen) mit Link dorthin. `step` ist die Nummer (ab 1) oder die Schritt-ID aus der Projektdatei. In deutschen Artikeln kommt die deutsche Fassung der Story, wenn es eine gibt.
- Der Kernsatz unter `MapView` kommt aus den Daten und ist englisch. In deutschen Artikeln deshalb `caption` setzen.

## Veröffentlichen

Ein Artikel erscheint im Build (und damit live) erst, wenn **beide** Felder gesetzt sind:

```yaml
reviewed_by: Name
reviewed_at: 2026-12-01
```

Ohne sie zeigt nur der Dev-Server den Artikel. Dann erst entstehen auch `/insights`, der Eintrag in der Sitemap (mit `lastmod` aus `updated_at` bzw. dem Veröffentlichungsdatum) und der Abschnitt „Insights“ in `/llms.txt`. `datePublished` ist `published_at`, sonst `reviewed_at`; `dateModified` ist `updated_at`, sonst das Veröffentlichungsdatum. `updated_at` nur bei inhaltlichen Änderungen setzen.

`check:seo` prüft das `Article`-Schema jeder Seite (Autor, Daten, Bild, URL = canonical, Sprache), dass jede Insight-Seite eines hat, dass kein Entwurf im Build landet und dass hreflang-Paare in beide Richtungen verlinken.

## Deutsche Fassung

`<slug>.de.mdx` neben die englische Datei legen, gleicher Slug, Text auf Deutsch. Sie erscheint unter `/de/einblicke/<slug>` erst mit eigenem `reviewed_by`/`reviewed_at`. Sind beide Fassungen veröffentlicht, verweisen sie per hreflang aufeinander (Seite und Sitemap), die deutsche trägt `translationOfWork`. Eine deutsche Datei ohne englisches Original bricht den Build ab.

## Regeln

- Jede Zahl nennt Jahr und Quelle. Zahlen aus den Seiten lieber per `MapView` zeigen als abschreiben: Die Karte wächst mit den Daten mit.
- Jede Aussage, die nicht allgemein bekannt ist, braucht eine Quelle in `sources`.
- Einen Navigationslink zu `/insights` gibt es noch nicht; er kommt mit dem ersten veröffentlichten Artikel (sonst zeigte er ins Leere).
