# The World's Resources – Offene Punkte & Roadmap

> **Aktueller Stand:** Die Website wird mit **Astro** gebaut (`npm run dev`, `npm run build`) und läuft über **Vercel** (`theworldsresources.org`). Bei jedem Pull Request prüft `.github/workflows/ci.yml` Daten, Build, SEO und Lighthouse. Frühere Schritte zum lokalen Test via `python3 -m http.server` sowie zum Deployment über GitHub Pages wurden entfernt bzw. archiviert.

---

## Offene Punkte

### Daten & Ressourcen

### Rechtliches & Datenschutz

### Technik & Architektur
- [ ] **Später:** Umstieg auf MapLibre GL + Vektor-Tiles, sobald die Datenmenge wächst.

---

## Erledigt

### Rechtliches & Datenschutz
- [x] **Datenschutzerklärung mit den geladenen Diensten abgeglichen** (PR #41) und um USA-Übermittlung (Data Privacy Framework) und Betroffenenrechte ergänzt (PR #42). Offen bleibt nur eine rechtliche Prüfung durch Fachleute und die EuGH-Berufung C-703/25 P zum Data Privacy Framework.

### Daten & Ressourcen
- [x] **Nettosaldo im Handel (01.12.2026):** Anlass: Deutschland stand als Nr. 2 der Stromexporteure da, obwohl es 2024 der größte Importeur (brutto) und netto der drittgrößte Importeur nach Italien und Großbritannien ist (Export 4,6 Mrd. USD, Import 7,2 Mrd. USD, Saldo −2,6 Mrd. USD, BACI). `build-trade.js` schreibt jetzt `netUsd` (Export − Import, letztes Jahr) je Gut und Marker. Karte: heller Ring und Tooltip „net importer/exporter“, wenn das Leitgut netto andersherum läuft (Goldring hat Vorrang), Legende ergänzt. Panel: Hinweis „Net importer“ mit Betrag, Rang als „#2 by export value, 2024“. Länderseiten: Hinweis in den Tabellen und im Leader-Satz, Methodik-Punkt. Auto-Story: Satz zum Saldo. CSV: Spalte `net_usd`. Betrifft 40 Länder-Gut-Kombinationen (u. a. USA/NL Rohöl, GB/HK Gold).
- [x] **Strom & Windkraft:** Offshore-Windparks DanTysk/Sandbank → SylWin1 → Büttel → SuedLink (2 Leitungen) sowie SuedOstLink (`germany/electricity.geojson`); neue Typen `power_plant` und `power_line`.
- [x] **Ressource 1 (Rohöl & Kraftstoffe):** Deutsche Import-Häfen, Pipelines (u. a. NWO, NDO, RRP, MVL, TAL, RDO), Raffinerien, Mittelplate sowie globale Ölfelder und Tanker-Korridore.
- [x] **Ressource 2 (Erdgas & LNG):** Deutsche LNG-Terminals (Wilhelmshaven, Brunsbüttel, Mukran), Anlandestationen (Dornum, Emden), Speicher (Rehden, Etzel) und Fernleitungen (NETRA, EUGAL, MEGAL, NEL, MIDAL, OAL, WAL, ETL 180).
- [x] **Ressource 3 (Lithium / Interkontinental):** Salar de Atacama (Chile) und Salar de Olaroz (Argentinien) ➔ Antofagasta ➔ Panamakanal ➔ Hamburg ➔ BASF Schwarzheide sowie Greenbushes (Australien) ➔ Bunbury ➔ China.
- [x] **Optionale 5. Ressource: Kupfer:** Globale Kupferlieferkette (Chile / Sambia ➔ Aurubis Kupferhütte Hamburg ➔ Verkabelung & Transformatoren).
- [x] **Quellen nachtragen:** Alle Features haben eine Quell-URL (EIA-Länderanalysen, EIA-Chokepoints, AER, bp, Betreiber- und Behördenseiten).
- [x] **Datenlizenz festlegen:** CC BY 4.0 für die Datensätze (`public/data/LICENSE.md`); MIT gilt für den Code.
- [x] **Routen per ID verknüpfen:** `from_node_id` / `to_node_id` sind Pflicht und werden vom Validator (`npm run validate:data`) geprüft.

### Produkt, Rechtliches & Infrastruktur
- [x] **Projektstruktur & Astro-Build:** Modulare Open-Source-Architektur (`public/data/`, `src/`, `docs/`, `scripts/`) mit statischem Astro-Build.
- [x] **Interaktive Map-Features:** Fließrichtungs-Animationen, Farbdifferenzierung, Perspektiven-Umschalter (*„🇩🇪 Deutschland“* / *„🌍 Interkontinental“*) und Lieferketten-Highlighting.
- [x] **„Aha-Moment“-Inspector:** Detailansicht für Alltagsbezüge (Flugbenzin BER, Kunstdünger, Smartphone-Akkus, Stromkabel) mit Datenquellen-Nachweis.
- [x] **Impressum ausfüllen:** Name und ladungsfähige Anschrift in den Impressumsseiten (`/legal`, `/de/impressum`) und `LEGAL_NOTICE.md` eingetragen (§ 5 DDG).
- [x] **CARTO-Key absichern:** Produktions-Key auf `theworldsresources.org` / `.com` beschränkt, eigener Key für `localhost`.
- [x] **Automatisierung & Hosting:** GitHub Actions Workflow `.github/workflows/ci.yml` (Datenprüfung, Build, SEO, Lighthouse); Live-Hosting über Vercel mit eigener Domain (`theworldsresources.org`).
- [x] **GitHub Pages abschalten:** Repository → Settings → Pages deaktiviert (alte GitHub-Pages-Schritte und `python3 -m http.server`-Workflow sind archiviert und nicht mehr relevant).
