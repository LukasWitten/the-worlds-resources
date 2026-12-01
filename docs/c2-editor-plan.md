# C2: Editor-MVP

Stand: 01.12.2026. Grundlage: [vision-assessment.md](vision-assessment.md) 1.1 (Editor), 4 (Projektformat), 6.1 (Mindestumfang für den Praxistest); ersetzt [MINI_EDITOR_PLAN.md](MINI_EDITOR_PLAN.md), dessen Erfolgskriterium gilt weiter: zwei Orte und eine Route in 15 Minuten, ohne Hilfe.

## Etappen (je ein PR)

| # | Inhalt | Status |
|---|---|---|
| C2.1 | **Gerüst** unter `/editor`: Karte, Orte, Wegpunkte und Routen setzen, verschieben (ziehen), löschen; Felder bearbeiten (Name, Art, Typ, Land, Güter, Beschreibung, Verkehrsträger); Rückgängig/Wiederholen; automatisch im Browser sichern; Datei speichern und öffnen; Beispielprojekt; Prüfungen wie in CI (`projectCheck.js`, gemeinsam mit `validate:data`) | ✅ 01.12.2026 |
| C2.2 | **Eigene Güter** (`x-…`, Stufe, `parent`) und **`process`** (Inputs → Outputs) an Verarbeitungsorten; Güterauswahl aus dem Katalog statt freier IDs | ✅ 01.12.2026: Abschnitt „Own goods“ im Projektfeld (Name, Stufe, Einheit, „Made from“, Farbe; Löschen entfernt alle Verweise nach Rückfrage), Güter-Chips mit Auswahlliste (eigene Güter zuerst, dann Katalog) an Orten und Routen, „What happens here“ mit Ein- und Ausgängen (Gut, Menge, Einheit) an Orten; eigene Güter färben die Routen |
| C2.3 | **Quellen und Verlässlichkeit** je Element (`claims`: belegt / plausibel / geschätzt), Quellenliste des Projekts, Ansicht „alle Elemente ohne Beleg“ | ✅ 01.12.2026: Abschnitt „Evidence“ an Orten und Routen (Verlässlichkeit, Quellen zum Ankreuzen, Notiz, „+ New source“), Quellenliste im Projektfeld (Titel, Link, Herausgeber, Abrufdatum, Art), Liste „Without a source“ zum Anklicken. Eine gelöschte Quelle verschwindet aus allen Belegen; ein „documented“-Beleg ohne Quelle wird zu „plausible“ |
| C2.4 | **Story-Schritte:** „Schritt hinzufügen“ merkt sich Ausschnitt und neu gezeichnete Elemente, Titel/Text, Reihenfolge, Abspielen (Präsentationsmodus aus C1), PNG-Export | ✅ 01.12.2026: Abschnitt „Story“ im Projektfeld: „+ Add step (current view)“ nimmt den Kartenausschnitt und alles noch nicht Gezeigte; je Schritt Titel, Text, Sekunden, Übergang (Fly/Cut), „Use view“, ↑ ↓ ✕ (ein gelöschter Schritt gibt seine Elemente an den nächsten weiter); „▶ Play story“ und ▶ je Schritt spielen im Editor mit dem Abspieler aus C1, samt PNG/ZIP-Export. `jumpToCamera()` jetzt gemeinsam in `storyLayers.js` |
| C2.5 | **Website-Daten übernehmen:** „In Editor öffnen“ auf der Karte (Kette, Ansicht) mit `ref`, Häfen und Korridore als Bausteine | ✅ 01.12.2026: „✎ Open in editor“ an jeder Lieferkette im Detailfeld der Karte und „✎ Open this view in the editor“ in der Seitenleiste (Übersicht, Ressourcen-, Ölfeld-Ansicht). `fromWebsite.js` macht aus Orten Knoten, aus Routen Kanten mit ihrem Verlauf als Knicke (höchstens 40), aus Ölfeldern einen Ort in der Mitte; jedes Element behält `ref`, Gut, Land und Quelle („documented“, wenn die Quelle einen Link hat). Getestet an allen 132 Elementen der Karte. Die Export-/Import-Ansicht folgt später (BACI-Flüsse als `twr-trade`) |
| C2.6 | **PPTX-Export** (eine Folie je Schritt, `pptxgenjs`), Berührungsbedienung (Ziehen auf dem Handy), Feinschliff; `/editor` wird indexiert | offen |

## Entscheidungen in C2.1

- **Speicher im Browser:** `localStorage` statt IndexedDB. Projekte sind klein (das Beispiel hat 3 KB, Lebkuchen 40 KB), `localStorage` reicht bis etwa 5 MB und ist einfacher. Der Rückgängig-Verlauf lebt nur bis zum Neuladen der Seite. Wechsel zu IndexedDB, wenn Projekte Bilder bekommen (C4).
- **Schema-Prüfung:** Im Browser laufen die inhaltlichen Prüfungen (`projectCheck.js`), nicht die JSON-Schema-Prüfung mit `ajv` (würde die Seite um gut 100 KB vergrößern). Der Editor erzeugt nur schemagerechte Daten; geöffnete Dateien prüft er auf Format und Version.
- **IDs** entstehen beim Anlegen aus dem Namen und bleiben danach gleich (Umbenennen ändert die ID nicht), damit Routen und Story-Schritte nicht brechen.
- `/editor` ist vorerst `noindex` und nicht in der Navigation verlinkt.
