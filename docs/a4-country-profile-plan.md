# A4: Länderprofil, Produktion, Abhängigkeit Tiefe 1

Stand: 01.12.2026. Grundlage: [map-extension-analysis.md](map-extension-analysis.md) Phase 4 (Punkte 16–18), 4.5 und 5.2; [vision-assessment.md](vision-assessment.md) Roadmap A4.

## Etappen (je ein PR)

| # | Inhalt | Status |
|---|---|---|
| A4.1 | **Länderprofil** im Länderpanel der Export-/Import-Ansicht: Umschalter „Exports ⇄ Imports“ oben im Panel (Land und Gut bleiben), Tabelle „Country profile“ mit Export, Import, Saldo und eigener Förderung je Rohstoff (Einheit, Jahr, Weltrang, Quelle). Gemeinsames Modul `src/modules/production.js` für USGS und EIA (auch von den Rohstoffseiten genutzt) | ✅ 01.12.2026 |
| A4.2 | **Versorgungsmix Tiefe 1** („Woher kommt Deutschlands Erdgas?“): eigene Förderung plus Importe nach Lieferland, nur für Güter, bei denen Förderung und Handel dasselbe zählen; **Importabhängigkeit** = Nettoimport / (Förderung + Nettoimport); Kennzeichnung „estimated“, Methodik-Abschnitt. **Re-Export-Drehscheiben** (viel Export ohne eigene Förderung) | ✅ 01.12.2026: `src/modules/supply.js` (rein, getestet, auch gegen die echten Daten: Deutschland Erdgas 93 % importabhängig, größter Lieferant Norwegen; Niederlande Rohöl als Drehscheibe). Im Importpanel „Where the … comes from“ mit Balken (eigene Förderung + Lieferländer), Importabhängigkeit und Badge „estimated“; im Exportpanel „Trading hub“. Methodik in `/methodology#supply-mix` |

## Vergleichbarkeit von Förderung und Handel (für A4.2)

Förderung und Handel dürfen nur zusammengerechnet werden, wenn sie dasselbe messen. BACI zählt Bruttogewicht, USGS bei den meisten Metallen den Metallgehalt.

| Gut | Förderung | Handel (BACI) | Vergleichbar? |
|---|---|---|---|
| Rohöl | EIA, kb/d | t (HS 2709) | ja, mit 7,33 bbl/t |
| Erdgas | EIA, bcm | t (HS 271111, 271121) | ja, mit 0,73 Mt je bcm; BACI erfasst Pipelinegas lückenhaft → Hinweis |
| Kohle | EIA, alle Sorten inkl. Braunkohle | nur Steinkohle (HS 2701) | **nein** |
| Eisenerz | USGS, verwertbares Erz | Erz brutto (HS 2601) | ja |
| Bauxit | USGS, trocken | brutto (HS 2606) | ja (Feuchte vernachlässigt) |
| Aluminium | USGS, Hütte | Rohaluminium (HS 7601) | ja |
| Siliziummetall | USGS, Hütte | HS 280461, 280469 | ja (Ferrosilizium fehlt auf beiden Seiten) |
| Naturgraphit | USGS | HS 2504 | ja |
| Gold, Platin | USGS, Bergbau | Barren und Halbzeug, vor allem Raffination, Lagerung und Recycling | **nein** |
| Kupfer, Nickel, Zink, Zinn, Kobalt, Mangan, Lithium, seltene Erden | Metall- bzw. Oxidgehalt | Erz, Konzentrat, Zwischenprodukte brutto | **nein** |
