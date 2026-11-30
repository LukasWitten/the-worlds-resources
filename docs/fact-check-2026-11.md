# Faktencheck der älteren Datensätze (Stand 30.11.2026)

Geprüft wurden alle Features, die bei den Korrekturen in PR #23 und #28 nicht angefasst wurden. Koordinaten wurden mit OpenStreetMap abgeglichen, Kapazitäten mit Betreiber- oder Behördenangaben.

## Korrigiert

| Feature-ID | Problem | Beleg | Neu |
|---|---|---|---|
| `refinery-schwedt` | Punkt lag 7 km östlich, schon in Polen | OSM „PCK Raffinerie“ | [14.2372, 53.0953], Quelle Bundestag hib 638/2026 |
| `refinery-leuna` | Punkt lag 3 km nördlich | OSM „TotalEnergies Raffinerie Mitteldeutschland“ | [12.0014, 51.2892] |
| `export-basra` | Punkt lag rund 70 km neben dem Terminal | OSM „Basrah Oil Terminal“ | [48.8052, 29.6848]; Pipeline und Schiffsroute angepasst |
| `pipeline-rostock-schwedt`, `rostock-port` | „6–9 Mt, wird ausgebaut“. Der Ausbau wurde nie umgesetzt. | [Bundestag hib 638/2026](https://www.bundestag.de/1204982) | bis zu 7 Mt/a je nach Rohölsorte, Status `operational` |
| `refinery-gelsenkirchen` | Gehört seit August 2026 der Klesch-Gruppe, nicht mehr bp; Kapazität 12,8 Mt | [Oilprice.com, 3.8.2026](https://oilprice.com/Company-News/BP-Completes-Sale-of-Gelsenkirchen-Refinery-to-Klesch-Group.amp.html) | rund 12 Mt/a, Betreiber Ruhr Oel GmbH (Klesch). „BP“ aus den Pipeline-Texten entfernt |
| `refinery-lingen` | 4,7 Mt | [bp Lingen – Was wir tun](https://www.bp.com/de_de/germany/home/wo-wir-sind/raffinerie-lingen/ueber-uns/was-wir-tun.html) | rund 5 Mt/a |
| `refinery-hamburg` | 5,2 Mt, Quelle nur Startseite | [OGJ 2024](https://www.ogj.com/refining-processing/article/55133818/holborn-taps-topsoe-technology-for-german-renewable-fuels-complex) | rund 5 Mt/a |
| `lng-wilhelmshaven` | 5–7,5 Mrd. m³, Betreiber falsch | [DET – Terminals](https://energy-terminal.de/en/terminals) | bis 4,8 Mrd. m³ (2026), plus Hinweis auf Wilhelmshaven 2 mit 4,3 Mrd. m³; Betreiber DET |
| `lng-brunsbuettel` | 4–5 Mrd. m³ | DET – Terminals | bis 4,0 Mrd. m³ (2026) |
| `gas-hub-dornum` | 18 Mrd. m³ gilt nur für Europipe I; die Herkunft „Troll und Ekofisk“ stimmte nicht | [Gassco – Europipe II](https://gassco.eu/en/rorledningsnettverk/europipe-ii/) | Landepunkt von Europipe I (Draupner) und II (Kårstø) |
| `gas-storage-rehden` | Quelle nur Startseite (Zahl stimmte) | [SEFE Storage – Rehden](https://sefe-storage.de/en/storage-locations/rehden-storage-facility) | Quelle ersetzt |
| `lithium-salar-atacama` | 180.000 t LCE veraltet; die Angabe „fast die Hälfte der Weltreserven“ stimmte nicht | [USGS MCS 2026](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-lithium.pdf) | 56.000 t Li-Inhalt 2025 (rund 300.000 t LCE); Chile hat etwa ein Viertel der Reserven (9,2 von 37 Mt) |

## Offen (nicht geändert, weil keine belastbare Quelle)

| Feature-ID | Problem | Hinweis |
|---|---|---|
| `pipeline-ndo` | 5 Mt/a | Zwei Sekundärquellen (GEM-Wiki, tankterminals.com) nennen 8 Mt/a. Eine Angabe von NDO oder Holborn fehlt. |
| `pipeline-rdo` | 10 Mt/a ohne Beleg | Laut Concawe hat TAL-OR (Ingolstadt–Karlsruhe) 14 Mt/a. Klären, ob RDO und TAL-OR hier dieselbe Leitung meinen. |
| `pipeline-tal`, `trieste-port` | Die Texte widersprechen sich: „100 % Bayern, 50 % BW“ gegen „über 90 % in Bayern und BW“ | Eine dpa-Meldung nennt laut TAL 100 % für beide Länder. Die TAL-Seite selbst ist noch nicht geprüft. |
| `pipeline-netra` | 20 Mrd. m³ | Wikipedia nennt 21,4 Mrd. m³. Eine Angabe von OGE fehlt. |
| `gas-hub-waidhaus` | „Hub für ca. 25 Mrd. m³“ | Nicht belegt; MEGAL allein hat rund 22 Mrd. m³. |
| `lithium-salar-atacama` | „2–3 g Lithium pro Smartphone“ | Nicht belegt |
| `refinery-lingen` | „größte Industrie-Elektrolyseure Deutschlands“ | Nicht belegt |
| Quellen | Noch nur Startseiten: `trieste-port`, `refinery-leuna`, `refinery-miro`, `refinery-bayernoil`, `pipeline-ndo`, `pipeline-tal`, `pipeline-rdo`, `shipping-*`, `gas-hub-waidhaus`, `pipeline-megal`, `pipeline-eugal`, `pipeline-netra`, `gas-hub-salzwedel`, `gas-hub-eugal-south`, `gas-hub-megal-west`, `gas-hub-lubmin`, `pipeline-etzel-rehden`, `pipeline-midal-*`, Lithium Hamburg/Schwarzheide/Antofagasta, `copper-nkt-cologne`, `rail-kansanshi-daressalaam` | Die Zahlen von Leuna (12 Mt), MiRO (14,9 Mt), Bayernoil (10,3 Mt), MEGAL (22 Mrd. m³) und EUGAL (55 Mrd. m³) passen zu Sekundärquellen. Es fehlt jeweils nur die konkrete Unterseite. |

Ölfelder und Exportkorridore (`oil_fields`, `oil_export_corridors`) sind nur auf Lage geprüft. Ihre Quellen sind Länderanalysen der EIA und tragen keine eigenen Kapazitätsangaben.
