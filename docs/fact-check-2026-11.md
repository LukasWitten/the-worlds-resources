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

## Nachträglich geklärt (zweite Runde)

| Feature-ID | Ergebnis | Beleg |
|---|---|---|
| `trieste-port`, `pipeline-tal` | TAL nennt für Süddeutschland 100 %, für Österreich 90 % und für Tschechien 50 %. Statt 43 Mt Kapazität steht jetzt der Ist-Wert 2024: 40,3 Mt entladen, 40 Mt gepumpt. Der Widerspruch zwischen den beiden Texten ist aufgelöst. | [TAL – Company profile](https://www.tal-oil.com/en/tal-group/company-profile), [TAL – Key facts](https://www.tal-oil.com/en/tal-group/keyfacts) |
| `pipeline-rdo` | Gemeint ist der TAL-Westast TAL-OR von Lenting nach Karlsruhe. Er ist 266 km lang statt 290 km (731 km ab Triest minus 465 km bis Ingolstadt). Für die 10 Mt gibt es keinen Beleg, deshalb steht dort jetzt „Hauptzulauf der MiRO (ca. 15 Mt)“. Die Angabe „über Schwäbisch Gmünd“ ist gestrichen. | [TAL – Lenting](https://www.tal-oil.com/en/transalpine-pipeline/lenting-tank-farm) |
| `pipeline-ndo` | Die 8 Mt stammen nur aus Sekundärquellen. Die Leitung trägt jetzt die Angabe „versorgt Holborn (ca. 5 Mt)“. | [OGJ 2024](https://www.ogj.com/refining-processing/article/55133818/holborn-taps-topsoe-technology-for-german-renewable-fuels-complex) |
| `pipeline-netra` | 21,4 Mrd. m³ und 408 km statt 20 Mrd. m³ und 341 km | [Wikipedia – Netra](https://en.wikipedia.org/wiki/Netra) |
| `gas-hub-waidhaus`, `pipeline-megal` | Die 25 Mrd. m³ waren nicht belegt. Jetzt steht dort „Startpunkt der MEGAL (ca. 22 Mrd. m³)“. Der Druck beträgt 80 bar, nicht 100 bar. | [Wikipedia – MEGAL](https://en.wikipedia.org/wiki/MEGAL_pipeline) |
| `refinery-miro` | ca. 15 Mt. Laut Unternehmen liefert MiRO ein Drittel des Benzins und ein Achtel des Diesels in Deutschland. Die Angabe „jeder vierte Liter Benzin und Diesel“ war ungenau. | [Wikipedia – MiRO](https://en.wikipedia.org/wiki/Mineraloelraffinerie_Oberrhein) |
| `refinery-leuna` | bis zu 12 Mt, bestätigt | [Pressemitteilung Sachsen-Anhalt 87/2022](https://presse.sachsen-anhalt.de/wp-content/uploads/pdf/ministerium-fuer-wissenschaft-energie-klimaschutz-und-umwelt_09_11_2022_Pressemitteilung_willingmann-besucht-totalenergies-raffinerie-mitteldeutschland-in-leuna.pdf) |
| `refinery-bayernoil` | 10,3 Mt, bestätigt | [OGJ 2024](https://ogj.com/refining-processing/refining/article/55236530/fire-erupts-at-german-refinerys-crude-unit) |
| `pipeline-eugal` | 55 Mrd. m³, bestätigt | [Fluxys 2021](https://www.fluxys.com/news/fluxys-deutschland/2021/20210408_eugal_full-capacity) |
| `processing-schwarzheide` | 400.000 E-Autos gilt als Anfangskapazität laut Planung von 2020 | [BASF 2020](https://www.basf.com/global/en/media/news-releases/2020/02/p-20-127) |
| `refinery-lingen` | „Deutschlands größte Elektrolyseure“ war nicht belegt; in Lingen baut auch RWE. Jetzt steht dort der 100-MW-Elektrolyseur von bp mit bis zu 11.000 t Wasserstoff im Jahr. | [bp, 23.7.2026](https://www.bp.com/de_de/germany/home/presse/nachrichten/2026-07-23-lingen-green-hydrogen-grosskomponenten-erreichen-den-standort.html) |
| `lithium-salar-atacama` | Die Angaben „2–3 g pro Smartphone“ und „8–12 kg pro E-Auto“ hatten keinen belastbaren Beleg und sind gestrichen. Jetzt steht dort der USGS-Wert: 88 % des Lithiums gehen in Batterien. | [USGS MCS 2026](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-lithium.pdf) |

## Einzelaussagen (dritte Runde)

| Feature-ID | Aussage | Ergebnis | Neu |
|---|---|---|---|
| `refinery-leuna` | „versorgt rund 1.300 Tankstellen“ | Keine Quelle gefunden | Gestrichen. Stattdessen steht dort, was die Quelle belegt: Die Raffinerie liegt im größten zusammenhängenden Chemiepark Europas. Vor dem Ukraine-Krieg kamen über 90 % des Rohöls aus Russland, Ende 2022 wurden diese Käufe beendet. Statt „modernste Raffinerie Deutschlands“ heißt es jetzt „eine der modernsten Europas“, wie in der Pressemitteilung. |
| `refinery-bayernoil` | „Flughafen München wird direkt aus Bayernoil und Burghausen versorgt“ | Nicht belegt. Laut [Bundeswehr](https://www.bundeswehr.de/de/organisation/luftwaffe/aktuelles/einmal-volltanken-bitte-was-unsere-jets-wo-tanken-5060220) wird München unter anderem über die NATO-Pipeline CEPS versorgt; das Kerosin kommt außerdem per Bahn. | Neuer Aha-Moment: Das gesamte Rohöl (rund 10 Mt) hat vorher über die TAL die Alpen überquert. Das Produkt heißt jetzt „Kerosin“ ohne „für MUC“. |
| `processing-schwarzheide` | „liefert an ACC und CATL“ | ACC kommt in keiner Quelle vor. Mit CATL hat BASF nur einen weltweiten Rahmenvertrag ohne Werksangabe. Den Liefervertrag für Schwarzheide hat BASF 2025 mit einem ungenannten Kunden verlängert ([BASF 2025](https://www.basf.com/global/en/media/news-releases/2025/09/p-25-159)). | „geht an Batteriezellhersteller in Europa“. Die Zusammenfassung lautet jetzt nicht mehr „modernste Europas“. |

## Startseiten-Quellen ersetzt (vierte Runde)

Alle 26 Features, die nur eine Startseite als Quelle hatten, verweisen jetzt auf eine konkrete Seite. Beim Prüfen der Texte haben sich diese Fehler gezeigt:

| Feature-ID | Problem | Neu |
|---|---|---|
| `route-atacama-antofagasta`, `port-antofagasta` | Am Salar wird kein Lithiumcarbonat hergestellt. Dort entsteht nur ein Lithiumchlorid-Konzentrat mit rund 6 % Lithium, das per Lkw zu den Werken Salar del Carmen und La Negra bei Antofagasta fährt. „Das Tor der Welt für Lithium und Kupfer“ war übertrieben. | Ablauf korrigiert ([Wikipedia – Salar de Atacama](https://en.wikipedia.org/wiki/Salar_de_Atacama)) |
| `pipeline-hetlingen-salzwedel` | Eine Gasleitung von Hetlingen nach Salzwedel ist nirgends belegt. Die ETL 180 endet laut Gasunie an den bestehenden Leitungen bei Hetlingen. | **Feature gelöscht** |
| `pipeline-etzel-rehden` | War als bestehende Leitung beschrieben. Tatsächlich baut OGE die Leitung Etzel–Wardenburg–Drohne erst: Der 60-km-Abschnitt bis Wardenburg ist seit 2025 fertig, der Rest noch im Bau. | Umbenannt, Status `under_expansion` ([OGE 2025](https://oge.net/en/press-releases/2025/golden-weld-heralds-completion)) |
| `gas-hub-eugal-south` | Lag rund 20 km neben Deutschneudorf, dem tatsächlichen Übergabepunkt | [13.4614, 50.6049]; die EUGAL-Linie endet jetzt dort ([Fluxys](https://www.fluxys.com/about-us/fluxys-deutschland/nel-eugal)) |
| `gas-hub-lubmin` | Der Text beschrieb Gas aus der Ostsee als laufenden Betrieb | Heute kommt das Gas über die OAL vom LNG-Terminal Mukran |
| `shipping-north-sea` | 250.000 t Tragfähigkeit | 260.000 t laut NWO |
| `shipping-mediterranean` | Unbelegte Herkunft „Zentralasien über Bosporus und Kaspisches Meer“ | Allgemein formuliert; neuer Aha-Moment: 423 Tanker brachten 2024 40,3 Mt nach Triest |
| `port-hamburg-copper` | „Europas größte Kupferhütte“ war nicht belegt | „Größte Hütte von Aurubis, rund 400.000 t Kupfer pro Jahr“ |
| `rail-aurubis-*` | Gießwalzdraht aus Hamburg war nicht belegt; die Lieferbeziehungen sind modelliert | „Raffiniertes Kupfer“; Hinweis im Text, dass die Route einen typischen Lieferweg zeigt und kein belegter Liefervertrag ist |
| `rail-kansanshi-daressalaam` | Der Text erweckte den Eindruck, das Kupfer fahre per Bahn | Ergänzt: Die TAZARA ist kaum ausgelastet, viel Kupfer fährt per Lkw |
| `gas-hub-salzwedel` | „Gas aus Wilhelmshaven über die NETRA“ war nicht belegt; Betreiber GASCADE stimmte nicht | Nur Dornum; Betreiber OGE |
| `route-rail-hamburg-schwarzheide`, `port-hamburg-lithium` | Kleinere Übertreibungen („bis zu 52 Lkw auf A24/A13“, „Kräne heben in Minuten vom Schiff auf den Zug“) | DB-Cargo-Angabe „rund 52 Lkw“; Ablauf in Altenwerder richtig beschrieben |

Der Link-Checker meldet fünf Seiten von bp, Hapag-Lloyd und Aurubis als nicht erreichbar. Die Seiten blockieren nur automatische Abrufe, im Browser oder per curl sind sie erreichbar.

## Wikipedia durch Betreiberseiten ersetzt (fünfte Runde)

| Feature-ID | Neue Quelle | Änderung |
|---|---|---|
| `refinery-miro` | [MiRO – Unternehmen](https://www.miro-ka.de/unternehmen) | Bestätigt: 15 Mt; jeder dritte Liter Benzin und jeder achte Liter Diesel |
| `pipeline-megal`, `gas-hub-waidhaus`, `gas-hub-megal-west` | [NaTran Deutschland – Infrastruktur](https://www.natran-deutschland.de/infrastruktur/) | Die 22 Mrd. m³ nennt der Betreiber nicht. Stattdessen: 1.161 km Leitungssystem, 320 TWh entnommen 2025, MEGAL Nord 460 km, in Waidhaus bis 84 bar. GRTgaz Deutschland heißt jetzt NaTran Deutschland. |
| `gas-hub-salzwedel` | [OGE – Beteiligungen (NETRA)](https://oge.net/en/we/company/affiliated-companies) | Bestätigt: Dornum–Salzwedel, norwegisches Gas, Eigentümer OGE und Gasunie |
| `port-hamburg-lithium` | [HHLA – CTA](https://hhla.de/en/the-power-of-networks/automation/cta-hamburg-the-container-terminal-altenwerder) | Bestätigt: fahrerlose Transporter, Umschlag von Straße und Schiene aufs Schiff |
| `route-atacama-antofagasta` | [Albemarle – Salar de Atacama](https://www.albemarle.com/cl/en/what-we-offer/reliable-supply/salar-de-atacama) | Laut Albemarle wird die Sole von 0,2 % auf 6 % Lithium eingedampft und per Tanklastwagen nach La Negra gebracht. Die Angabe „12–18 Monate“ ist gestrichen. |
| `port-antofagasta` | [Albemarle – La Negra](https://www.albemarle.com/cl/en/what-we-offer/reliable-supply/la-negra) | La Negra liegt 27 km südöstlich von Antofagasta |

**Bleiben bei Wikipedia**, weil die Betreiber die Angaben nicht online stellen oder ihre Seite Abrufe blockiert:

| Feature-ID | Grund |
|---|---|
| `pipeline-netra` | OGE bestätigt den Verlauf, nennt aber weder 21,4 Mrd. m³ noch 408 km |
| `pipeline-midal-north`, `pipeline-midal-south` | GASCADE führt die MIDAL ohne Kennzahlen auf |
| `shipping-dover-rotterdam` | Weder Port of Rotterdam noch Rijkswaterstaat nennen online die Maße des Eurogeul |
| `rail-kansanshi-daressalaam` | Die TAZARA-Seite nennt 1.860 km und die Geschichte der Bahn, aber nichts zu Kupfer und heutiger Auslastung |
| `route-shanghai-zhangjiagang-lithium` | Tianqi hat keine auffindbare Seite zum Werk Zhangjiagang; Wikipedia belegt nur die Lage am Jangtse |

## Weiterhin offen

Die sechs Wikipedia-Quellen oben. Die Ölfelder und Exportkorridore (`oil_fields`, `oil_export_corridors`) sind nur auf ihre Lage geprüft. Als Quellen dienen Länderanalysen der EIA, die keine eigenen Kapazitätsangaben enthalten.
