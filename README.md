# RUS-indikatorer

## Dokumentbaserade indikatorer 3.4 och 4.4

| Indikator | Indikatorsida | Täckning och status |
| --- | --- | --- |
| 3.4/4 | [Beviljade medel inom Horisont Europa till deltagare i Norrbotten](3.4/4/) | Årsbok 2023: ackumulerat från programstart 2021, bilagor till och med februari 2024. Euro. Ändrad definition godkänd av beställaren. |
| 3.4/5 | [Nationella varumärkesansökningar per län](3.4/5/) | 2020–2025, alla 21 län. PRV:s årsböcker 2024 och 2025. |
| 3.4/6 | [Nationella designansökningar per län](3.4/6/) | 2020–2025, alla 21 län. Den nyare utgåvan gäller vid överlapp; revideringar visas. |
| 3.4/7 | [Svenska patentansökningar per län](3.4/7/) | 2014–2024, alla 21 län. År 2025 avvisas eftersom källans länssumma avviker från totalraden med 300 ansökningar. |
| 4.4/5 | [Närhet till bredband med 1 Gbit/s](4.4/5/) | 2021–2025, länet, riket och Norrbottens 14 kommuner. Hushåll/företag och totalt/tätbebyggt/glesbebyggt. |
| 4.4/6 | [Mobiltäckning för tal](4.4/6/) | 2016–2024, samma geografier. Grund, +8 dB och +16 dB. Metodbrott 2020. Teknikurvalet i bilagan 2025 behöver verifieras innan året kan läggas till. |

[Fullständig källgranskning, originalhänvisningar, kontroller och drift](docs/prv-pts-horisont.md).
Varje sida har CSV för valda eller alla data, med källversion och sida/cell. PRV-sidorna jämför län och PTS-sidorna öppnas med kommunernas karta.
Länkarna ovan blir publika efter att PR:en sammanfogats och GitHub Pages publicerat ändringen.

Källornas separata arbetsflöden [PRV](.github/workflows/webbdata-prv.yml), [PTS](.github/workflows/webbdata-pts.yml) och [Vinnova](.github/workflows/webbdata-vinnova.yml) återanvänder en gemensam dokumentkörning med godkänd automatisk publicering. Validerade JSON-, CSV- och källversionsfiler sparas på main och kontrolleras mot GitHub Pages. Körningarna använder samma kö som övriga källor och läser aktuell main när de får börja. De befintliga källornas körningar påverkas inte. Kör exempelvis `python scripts/uppdatera_dokumentdata.py --source=pts`; `--force` tvingar ombearbetning. Filer med oförändrad stark ETag behöver inte hämtas. I övriga fall jämförs SHA-256 före bearbetning. En ny filadress eller ny årgång läggs till efter metod- och layoutgranskning i `scripts/dokumentkallor.json`.

Webbvisualiseringar för uppföljningen av Norrbottens regionala utvecklingsstrategi.

## Publicerade indikatorsidor

- [1.1/1 Kulturkostnad per invånare](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.1/1/)
- [1.2/1 Färdigställda bostäder i nybyggda hus](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.2/1/)
- [1.2/2 Bostadsbestånd](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.2/2/)
- [1.2/3 Bostadsmarknadsläget](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.2/3/)
- [1.2/5 Digitalt tillgängliggjorda detaljplaner](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.2/5/)
- [1.2/6 Kommunalt avfall till deponi](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.2/6/)
- [1.4/1 Medellivslängd](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.4/1/)
- [1.4/2 Föräldrapenning och VAB](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.4/2/) · [VAB direkt](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.4/2/vab/)
- [1.4/3 Ohälsotalet](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.4/3/)
- [1.4/4 Unga som varken arbetar eller studerar](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.4/4/)
- [1.4/5 Anmälda brott mot person och förmögenhet](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.4/5/)
- [2.1/1 Rekryteringsläget](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.1/1/)
- [2.1/2 Befolkningsutveckling efter ålder och kön](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.1/2/)
- [2.1/3 Gymnasiebehörighet efter årskurs 9](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.1/3/)
- [2.1/4 Grundläggande högskolebehörighet efter gymnasiet](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.1/4/)
- [2.1/5 Ekonomisk försörjningskvot](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.1/5/)
- [2.2/1 Sysselsatta efter bransch och utbildningsnivå](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.2/1/)
- [2.2/2 Sysselsatta i näringslivet och offentlig förvaltning](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.2/2/)
- [2.2/3 Median nettoinkomst](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.2/3/)
- [2.2/4 Arbetslöshet](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.2/4/)
- [2.2/5 Långtidsarbetslösa](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.2/5/)
- [2.2/6 Sysselsättningsgrad](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.2/6/)
- [2.3/1 Befolkningens utbildningsnivå](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.3/1/)
- [2.3/2 Elever som fullföljt gymnasieutbildning inom fyra år](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.3/2/)
- [2.3/3 Övergång till eftergymnasial utbildning](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.3/3/)
- [2.3/4 Deltagare i folkbildning](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.3/4/)
- [2.4/1 Inflyttning](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.4/1/)
- [3.1/2 Andel företagare bland de sysselsatta](https://utvecklanorrbotten.github.io/RUS-indikatorer/3.1/2/)
- [3.2/1 Branschbredd](https://utvecklanorrbotten.github.io/RUS-indikatorer/3.2/1/) · [Utveckling över tid](https://utvecklanorrbotten.github.io/RUS-indikatorer/3.2/1/?diagram=utveckling)
- [4.3/2 Växthusgasutsläpp från transporter](https://utvecklanorrbotten.github.io/RUS-indikatorer/4.3/2/)
- [4.3/3 Skadade i fall-, påkörnings- och cykel-mopedolyckor](https://utvecklanorrbotten.github.io/RUS-indikatorer/4.3/3/)

## Publicerade datafiler för målbild 1.2

- [1.2/1 Färdigställda bostäder i nybyggda hus (JSON)](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.2/1/data.json)
- [1.2/2 Bostadsbestånd (JSON)](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.2/2/data.json)
- [1.2/3 Bostadsmarknadsläget (JSON)](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.2/3/data.json)
- [1.2/5 Digitalt tillgängliggjorda detaljplaner (JSON)](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.2/5/data.json)
- [1.2/6 Kommunalt avfall till deponi (JSON)](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.2/6/data.json)

## Prototyper för inbäddning

- [Grundprototyp för inbäddning](https://utvecklanorrbotten.github.io/RUS-indikatorer/)
- [Avancerat inbäddningstest](https://utvecklanorrbotten.github.io/RUS-indikatorer/test/)

## Lokala källfiler

[Uppladdningsguide och mappar för Kulturdatabasen, Brå, Länstrafiken, Pipos och Energiluppen](indata/README.md). Guiden innehåller direkta uppladdningslänkar på `main` och instruktioner för Git. Originalfiler kan laddas upp utan bearbetning. Filerna blir offentliga.

## Uppdatera statistik

Varje källa körs på måndagar kl. 06.37 UTC. Välj källans arbetsflöde och **Run workflow** på `main` för en manuell körning. SCB och Strada har också valet **Hämta data även om metadata är oförändrade**.

| Arbetsflöde | Indikatorer | Kontroll före hämtning |
| --- | --- | --- |
| [SCB](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/actions/workflows/webbdata-scb.yml) | 1.1/1, 1.2/1–2, 1.4/1 och 1.4/3, 2.1/1–5, 2.2/1–4, 2.2/6, 2.3/1, 2.3/3–4, 2.4/1 och 3.1/2 | `pxweb2r` läser tabellmetadata. Uppdateringstidpunkten jämförs per tabell med den senast validerade exporten. För folkmängd kontrolleras även om SCB har lagt till en årstabell. |
| [Kolada](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/actions/workflows/webbdata-kolada.yml) | 1.2/3, 1.2/6, 1.4/2, 1.4/4, 2.2/5, 2.3/2 och 3.2/1 | Data hämtas varje gång. KPI-metadata beskriver nästa planerade publicering, och historiska värden kan revideras mellan publiceringstillfällena. |
| [Digitala detaljplaner](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/actions/workflows/webbdata-ngp.yml) | 1.2/5 | En ny ögonblicksbild hämtas varje gång. Sammanställningen omfattar Norrbottens 14 kommuner och kräver inga API-nycklar. |
| [SMHI](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/actions/workflows/webbdata-smhi.yml) | 4.3/2 | Arbetsboken hämtas varje gång. Uppdateringsdatumet läses ur arbetsboken. |
| [Transportstyrelsen Strada](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/actions/workflows/webbdata-strada.yml) | 4.3/3 | HTTP HEAD läser ETag för båda arbetsböckerna. Filerna hämtas om en version ändrats eller filversionen saknas. |

Första körningen skapar en referensversion efter validerad hämtning. SCB och Strada hämtar därefter data vid ändrad källversion, ändrad bearbetningskod eller ändrat dataurval. Om en metadatakontroll misslyckas försöker körningen hämta data direkt. Versionsfilerna under `.github/kallstatus/` sparas med tillhörande data på `main`. Fältet `updated` i webbfilen visar det styrande källdatumet.

Arbetsflödena använder samma kod för hämtning, validering och GitHub Pages. De köas för att spara till och publicera från aktuell `main` i turordning. Varje körning kontrollerar sina egna datafiler på webbplatsen. Vid fel behåller indikatorn sin senast validerade datafil. Körsammanfattningen visar vilka indikatorer som hämtades, var oförändrade eller misslyckades.

| Indikator | Källa | Datafil |
| --- | --- | --- |
| 1.1/1 Kulturkostnad per invånare | SCB, TAB4199 (tkr), TAB4242 (mnkr) och folkmängd den 31 december | [JSON](1.1/1/data.json) |
| 1.2/1 Färdigställda bostäder i nybyggda hus | SCB, TAB4193 | [JSON](1.2/1/data.json) |
| 1.2/2 Bostadsbestånd | SCB, TAB824 | [JSON](1.2/2/data.json) |
| 1.2/3 Bostadsmarknadsläget | Boverkets bostadsmarknadsenkät via Kolada, U30446, U30456, U30458, U30460 och U30461 | [JSON](1.2/3/data.json) |
| 1.2/5 Digitalt tillgängliggjorda detaljplaner | Digitala detaljplaner (underlag från NGP) | [JSON](1.2/5/data.json) |
| 1.2/6 Kommunalt avfall till deponi | Avfall Sverige via Kolada, U07519 | [JSON](1.2/6/data.json) |
| 1.4/1 Medellivslängd | SCB, TAB4394 | [JSON](1.4/1/data.json) |
| 1.4/2 Föräldrapenning och VAB | Kolada, N00942 och N00944 | [Föräldrapenning](1.4/2/data.json) · [VAB](1.4/2/vab/data.json) |
| 1.4/3 Ohälsotalet | SCB, TAB1767 för kommun och TAB1768 för län | [JSON](1.4/3/data.json) |
| 1.4/4 Unga som varken arbetar eller studerar | Kolada, N02797 | [JSON](1.4/4/data.json) |
| 2.1/1 Rekryteringsläget | SCB LOR, TAB2527, TAB6056 och TAB6533 | [JSON](2.1/1/data.json) |
| 2.1/2 Befolkningsutveckling efter ålder och kön | SCB, TAB638 t.o.m. 2024 och TAB6776 från 2025 | [JSON](2.1/2/data.json) |
| 2.1/3 Gymnasiebehörighet efter årskurs 9 | SCB, TAB1804 för kommun, TAB1807 för län och TAB1813 för riket | [JSON](2.1/3/data.json) |
| 2.1/4 Grundläggande högskolebehörighet efter gymnasiet | SCB, TAB1804 för kommun, TAB1807 för län och TAB1813 för riket | [JSON](2.1/4/data.json) |
| 2.1/5 Ekonomisk försörjningskvot | SCB, slutlig BAS i TAB3157 och samma folkmängd som 2.1/2 | [JSON](2.1/5/data.json) |
| 2.2/1 Sysselsatta efter bransch och utbildningsnivå | SCB, Befolkningens arbetsmarknadsstatus, TAB1786 | [JSON](2.2/1/data.json) |
| 2.2/2 Sysselsatta i näringslivet och offentlig förvaltning | SCB, Befolkningens arbetsmarknadsstatus, TAB3176 | [JSON](2.2/2/data.json) |
| 2.2/3 Median nettoinkomst | SCB, inkomst- och taxeringsregistret, TAB354 | [JSON](2.2/3/data.json) |
| 2.2/4 Arbetslöshet | SCB, Befolkningens arbetsmarknadsstatus, TAB2921 | [JSON](2.2/4/data.json) |
| 2.2/5 Långtidsarbetslösa | Kolada, N03946 | [JSON](2.2/5/data.json) |
| 2.2/6 Sysselsättningsgrad | SCB, Befolkningens arbetsmarknadsstatus, TAB2921 | [JSON](2.2/6/data.json) |
| 2.3/1 Befolkningens utbildningsnivå | SCB, TAB3981 | [JSON](2.3/1/data.json) |
| 2.3/2 Elever som fullföljt gymnasieutbildning inom fyra år | Kolada, N17461 | [JSON](2.3/2/data.json) |
| 2.3/3 Övergång till eftergymnasial utbildning | SCB, TAB6614 | [JSON](2.3/3/data.json) |
| 2.3/4 Deltagare i folkbildning | SCB, TAB4474 | [JSON](2.3/4/data.json) |
| 2.4/1 Inflyttning | SCB, TAB4693 och TAB6657 samt folkmängd från TAB638 och TAB5557 | [JSON](2.4/1/data.json) |
| 3.1/2 Andel företagare bland de sysselsatta | SCB, slutlig BAS efter arbetsställets belägenhet, TAB3166 | [JSON](3.1/2/data.json) |
| 3.2/1 Branschbredd | SCB via Kolada, N45702 | [JSON](3.2/1/data.json) |
| 4.3/2 Växthusgasutsläpp från transporter | Nationella emissionsdatabasen, SMHI | [JSON](4.3/2/data.json) |
| 4.3/3 Skadade i fall-, påkörnings- och cykel-mopedolyckor | Transportstyrelsen, Strada | [JSON](4.3/3/data.json) |

För **1.1/1** summeras SCB:s fyra kommunala kulturposter före division med folkmängden. Regionen är en egen huvudman. I kommunvyn visas kommunens egen kostnad. För länet och riket kan huvudmännen visas var för sig eller tillsammans.

[4.4/2 Elproduktion per energislag](https://utvecklanorrbotten.github.io/RUS-indikatorer/4.4/2/) väntar på ett manuellt uttag från Energiluppen. Lägg exporten i [indata/energiluppen/4.4-2](indata/energiluppen/4.4-2/).

Pipos-uttag för den planerade indikatorn **1.3/2 Närhet till dagligvarubutik** läggs i [indata/pipos/1.3-2](indata/pipos/1.3-2/). Där finns instruktioner för uppladdning i GitHub och med Git.

För **3.1/2** används SCB:s publicerade antal sysselsatta som nämnare i varje grupp. Från 2024 gäller en ändrad företagarindelning.

Bostadsmarknadsläget avser kommunernas bedömningar. Koderna är 0 för underskott, 1 för balans och 2 för överskott. Saknade svar lagras som `null`. Källdatum lämnas tomt eftersom Koladas aktuella KPI-metadata avser nästa planerade publicering.

Det lokala R-flödet kan användas separat för Power BI eller för analys av känsliga uppgifter. Webbflödet hämtar sina underlag direkt från de angivna källorna. En källa kan köras lokalt med `Rscript r/uppdatera_webbdata.R --source=scb`. Välj enskilda indikatorer med exempelvis `Rscript r/uppdatera_webbdata.R 1.2/1 1.2/3`. Lägg till `--force` för att hämta även vid oförändrad metadata. [r/webbkallor.R](r/webbkallor.R) anger källans indikatorer och vilka SCB-tabeller metadatakontrollen ska omfatta.

För rekryteringsläget används SCB:s ovägda andelar och osäkerhetsmarginaler för Norrbotten och riket. Webbdata för indikatorn har kvartalskoder i `periods` och en extra lista med marginaler sist i varje serie. Listorna följer samma periodordning. Prickade och saknade värden lagras som `null`.

Den gemensamma [folkmängdstabellen](data/folkmangd.csv) innehåller folkmängden den 31 december från 1995 för riket, länet och de 14 kommunerna. SCB-flödet sparar totalerna från samma uttag som 2.1/2 och räknar om länstalen i 1.4/5. Lokalt kan du efter SCB-körningen köra `python python/hamta_bra.py --population-only`.

Befolkningsutvecklingen använder åldersgrupperna 0–19, 20–64 och 65+. Från 2025 hämtas åldersgrupper och totaler direkt från SCB. Andelar har folkmängden inom samma geografi och könskategori som nämnare. [SCB:s frågor och svar om CKM](https://www.scb.se/FAQ-CKM)

Den ekonomiska försörjningskvoten anger slutligt årsgenomsnitt av antal sysselsatta 15–74 år efter bostadens belägenhet per 100 invånare i alla åldrar den 31 december. Serien börjar 2020 och omfattar de år som båda källorna täcker.

Målbild **2.2** omfattar Norrbottens kommuner, länet och riket. Indikator 1 och 2 visar antal kvinnor och män efter arbetsställets belägenhet för valt år. SCB:s branschtabell redovisar separata utbildningsnivåer. Sektorjämförelsen använder SCB:s grupper näringslivet och offentlig förvaltning. Indikator 3 visar median nettoinkomst i tusen kronor i löpande priser. Valen för födelseregion och vistelsetid följer vilka kombinationer SCB redovisar. Indikator 4 och 6 använder SCB:s publicerade procenttal från samma slutliga årstabell. Nämnarna är arbetskraften för arbetslöshet och befolkningen i vald åldersgrupp för sysselsättningsgrad.

### Hämta digitalt tillgängliggjorda detaljplaner

Kör [Digitala detaljplaner](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/actions/workflows/webbdata-ngp.yml) med **Run workflow** på `main`, eller invänta veckokörningen. Inga API-nycklar behövs.

Den offentliga kommunstatistiken som Daniel Regemar tar fram från NGP används som enda källa. Alla 14 kommuner måste ha ett uttryckligt antal, och summan för Sveriges redovisade kommuner måste stämma med sammanställningens rikssiffra. Saknade kommuner och ofullständiga svar avbryter uppdateringen. [Kommunstatistik](https://digitaladetaljplaner.se/data/) · [Beskrivning av sammanställningen](https://digitaladetaljplaner.se/om/)

För källan används sammanställningens senaste datadatum i riket. Årets senaste mätning sparas. Äldre mätår behålls och en äldre sammanställning får aldrig skriva över en nyare mätning. Källa och datum för respektive år visas på sidan och följer med vid nedladdning.

## Företags- och yrkesindikatorer

| Indikator | Förstakälla | Täckning och status |
| --- | --- | --- |
| [3.1/1 Lokalt företagsklimat](3.1/1/) | Svenskt Näringsliv, Rankingresultat.xlsx | 2009–2026, Norrbottens 14 kommuner. Publicerad ranking med karta, tidsserie och CSV. |
| [3.1/3 Nystartade företag](3.1/3/) och [företagskonkurser](3.1/3/konkurser/) | Tillväxtanalys, nystartade_foretag_kvartal_kom.px och 05_konkurser_ar_kom.px | Nyföretagande 2011K1–2026K2; konkurser 1996–2025. Norrbottens 14 kommuner. Separata kvartals- och årsvyer med CSV. |
| [3.2/2 Chefer efter kön och bransch](3.2/2/) | SCB BAS, TAB4436 via pxweb2r | 2020–2024, kommun/län/rike. Andel inom samma bransch, geografi och år. |
| [3.4/3 Yrken med krav på högskolekompetens](3.4/3/) | Samma SCB-uttag | 2020–2024, kommun/län/rike. SSYK 2 och 3 redovisas var för sig, efter kön. |

SCB-flödet omfattar även 3.2/2 och 3.4/3. Ett uttag per år återanvänds i samma körning. Oförändrad SCB-metadata gör att datahämtningen hoppas över. [Tillväxtanalys](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/actions/workflows/webbdata-tillvaxtanalys.yml) har ett tunt källflöde till samma gemensamma körning, med veckovis hämtning eftersom källans API saknar giltig uppdateringstid. Det omfattar både nyföretagande och konkurser. [Svenskt Näringsliv](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/actions/workflows/webbdata-foretagsklimat.yml) hämtar publicerad totalranking veckovis och erbjuder CSV med källangivelse.

[Källgranskning, metodbrott, kontrollvärden, provkörningar och definitioner](docs/fyra-foretags-yrkesindikatorer.md).

## Hälsa och välmående

[Power BI-original, källurval och kontroller för målbild 1.4](docs/malbild-1.4.md).

## Gymnasiet och långtidsarbetslöshet

[Power BI-original, källurval och kontroller för 2.1/3, 2.2/5 och 2.3/2](docs/powerbi-kompetens.md).

## Avfall till deponi, inflyttning och branschbredd

[Power BI-original, definitioner och historiska kontroller för 1.2/6, 2.4/1 och 3.2/1](docs/powerbi-avfall-inflyttning-branschbredd.md).

## Förhandsgranska och bädda in

Kör `python -m http.server 8000` i repo-roten och öppna en indikators sökväg, till exempel `/1.2/1/`, på den lokala servern.

Använd respektive sidas webbadress som iframe-källa i Umbraco och sätt en beskrivande titel på ramen. Sidan anpassar sig till bredden och kan rullas i en kort ram. När modulen stödjer flexibel höjd kan den använda meddelandet `{ type: "rus:height", height }`. Hanteraren ska verifiera både publiceringens origin och att `event.source` är den aktuella ramens `contentWindow` innan höjden sätts.

Översikten för **2.1/1 Rekryteringsläget** visar alla tre diagram. För ett diagram per iframe, använd den länk som motsvarar diagrammet.

- [Rekryteringsaktivitet och upplevda problem](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.1/1/?diagram=rekryteringsaktivitet)
- [Utfall av rekryteringen](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.1/1/?diagram=rekryteringsutfall)
- [Anställningsplaner](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.1/1/?diagram=anstallningsplaner)

**2.1/5 Ekonomisk försörjningskvot** öppnas med en karta över länets kommuner för det senaste året. Klicka på en kommun för att visa tidsserien. Färgskalan är gemensam för alla år.

[Granskning av målbild 4.3 och struktur för fler indikatorer](docs/malbild-4.3.md)

Målbild **2.3**: Utbildningsandelarna beräknas inom samma geografi, ålder och kön, inklusive personer med okänd utbildning i nämnaren. Övergången till eftergymnasial utbildning visar avgångsläsåret och följer bostadens läge. Senaste valbara år följer vald uppföljningstid; ej möjliga uppföljningar visas inte som noll. Folkbildning använder SCB:s totaler utan summering över verksamhetsformer eller studieförbund.

### 1.4/5 Anmälda brott

[Brås årsvisa kommuntabell](https://statistik.bra.se/solwebb/action/start) ger antal och brott per 100 000 invånare för grupperna 11086 och 11087. Startfilen för 1996–2025 bygger på [Luleå-statistiks Brå-uttag](https://github.com/Lulea-statistik/BR-brottsstatistik/tree/main/data/annual_all). Riket hämtas direkt från Brås årsvisa landstabell. Norrbotten summerar de 14 kommunerna för hela serien från 1996. Brott utan känd kommun faller utanför länssumman. För länstalet per 100 000 används medelvärdet av SCB:s folkmängd vid årets början och slut från den gemensamma folkmängdstabellen.

Arbetsflödet Brå kontrollerar på söndagar de två senaste sparade åren och alla nya år direkt hos Brå. Välj full historik vid äldre revideringar. För lokal körning med Python 3.12, installera `bra-scraper==0.2.4` och kör `python python/hamta_bra.py --full` från repots rot.

## Gemensam standard för visualiseringar

Kulturkostnad är referens för verktygsrad, kartor och tabeller. Använd samma versionsangivelse för indikator.css och indikator.js som på 1.1/1 när nya sidor skapas. Registrera sidan i assets/indikatorer.json och behåll befintliga adresser och diagramparametrar vid uppdateringar.

- Filter öppnar de val som har minst två användbara alternativ. En karta visar kommunerna tillsammans. Därför döljs geografivalet och jämförelser på kartor. Årsreglaget ligger separat.
- Jämförelse med riket och länet kräver tillgänglig statistik. Index kräver ett gemensamt positivt basvärde. Specialvyer behåller sina egna geografival.
- Visa som tabell följer urvalet. Valda data avser visade serier och tidsperioder. Alla data omfattar hela indikatorns datafil, inklusive övriga deldiagram på rekryteringssidan.
- PNG har bredden 1 600 pixlar. Diagrammens höjd följer figur och legend. Kartor och kulturkostnadens särskilda tidsserie behåller höjden 1 000 pixlar. Använd indikatorns namn i filnamn och ange källa i bilden.
- Kontrollera tangentbord, mobilbredd, tabell, bild, båda datafilerna och kartans årsbyte. Kör tests/rus.mjs med Playwright och en lokal webbserver på port 8080.

## Fem indikatorer – förstakällor och verifiering

Denna etapp återanvänder och utökar 2.3/3–4 på aktuell `main` samt tillför tre sidor:

| Indikator och sida | Förstakälla som används | Verifierad tidsperiod och geografi |
| --- | --- | --- |
| [1.1/5 LOK-deltagare](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.1/5/) | RF, årsarbetsböckernas **Tabell Kommun**, färdiga könsuppdelade nyckeltal | 2021–2024, Norrbottens 14 kommuner |
| [2.3/3 Övergång till eftergymnasial utbildning](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.3/3/) | SCB **TAB6614** via `pxweb2r` | Avgångsläsår 2013/14–2023/24; kommuner, Norrbottens län och riket. Slutår följer vald uppföljningstid. |
| [2.3/4 Deltagare i folkbildning](https://utvecklanorrbotten.github.io/RUS-indikatorer/2.3/4/) | SCB **TAB4474**, folkbokföringsregion, via `pxweb2r` | 2020–2025; kommuner, Norrbottens län och riket |
| [4.2/1 Laddpunkter](https://utvecklanorrbotten.github.io/RUS-indikatorer/4.2/1/) | Kolada **N07710–N07713** | 2023–2025, Norrbottens 14 kommuner, med källans luckor |
| [4.4/3 Energi i flerbostadshus](https://utvecklanorrbotten.github.io/RUS-indikatorer/4.4/3/) | Energimyndighetens **Energistatistik för flerbostadshus**, Excel **T3.9** | 2023 och 2024, samtliga 21 län och riket; separata länsjämförelser med metodnot |

Länkar till nya sidor blir tillgängliga när etappen har sammanfogats och GitHub Pages har publicerats. Inget källbyte har gjorts. [Källor, urval, kontrollvärden och begränsningar](docs/fem-indikatorer-forstakallor.md).

- [RF:s arbetsflöde](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/actions/workflows/webbdata-rf.yml) och [Energimyndighetens arbetsflöde](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/actions/workflows/webbdata-energi.yml) återanvänder den gemensamma körningen och körs måndagar 06.37 UTC. Filmetadata kontrolleras först: ETag, eller Last-Modified tillsammans med filstorlek. RF:s källsida läses även för att upptäcka nya årsarbetsböcker. Vid ofullständig metadata hämtas och valideras filerna direkt.
- SCB:s befintliga arbetsflöde omfattar 2.3/3–4. Koladas befintliga arbetsflöde omfattar nu även 4.2/1 och läser KPI-metadata före data. Koladas nästa planerade publiceringsdag används inte som senaste uppdateringsdag.
- Energiflödet bevakar de verifierade arbetsböckerna för 2023–2024. Ytterligare statistikår behöver verifieras och läggas till i indikatorns `files` i `assets/indikatorer.json`.
- Ingen manuell filuppladdning behövs för de år som ingår. Hämtning och export har provkörts med verkliga data. Saknade och sekretessmarkerade värden bevaras som `null` i JSON och tomma värdeceller i CSV.
- [Webbläsarkontrollen](.github/workflows/fem-indikatorer-kontroll.yml) testar samtliga fem sidor på desktop och mobil, kartklick, uppföljningstid, måttväxling och CSV. Kontrollvärdena motsvarar förstakällorna vid granskningen den 5 december 2026.

## Cykelväg, flyg och sjöfart

- [4.1/3 Cykelväglängd per invånare](4.1/3/): Miljöbarometerns publicerade kommun- och riksvärden, 2021–2025.
- [4.2/2 Passagerartrafik](4.2/2/): Transportstyrelsens EntryScape, fem flygplatser, 2005–2025; ankomst, avgång och summa för linjefart och charter.
- [4.2/3 Godshantering](4.2/3/): Trafikanalys årsarbetsbok tabell 20, Luleå och Piteå, lastat/lossat, 1 000 ton, 2024–2025.
- [Fartygsanlöp](4.2/3/fartyg/): samma årsarbetsbok, tabell 19, ankommande handelsfartyg, 2024–2025.

Källflödena `miljobarometern`, `flyg` och `sjotrafik` körs veckovis via samma validering och publiceringskö som övriga källor. Sjöfartsflödet hittar automatiskt den senaste årsarbetsboken på Trafikanalys publiceringssida, läser om senaste och föregående år och behåller äldre sparad historik. Ingen årlig ändring av filadress behövs. Vid ändrad tabellstruktur avbryts hämtningen och senast validerade data behålls. Full hämtning görs varje gång eftersom något tillförlitligt versionsdatum inte har verifierats. Inga nya secrets krävs.

1.4/5 Anmälda brott återstår: Brås angivna SOL-tjänst kunde inte nås (HTTP 503). Ingen ersättningskälla eller egen beräkning av befolkningsrelaterade brottstal används.

[Källgranskning och kvarstående verifiering](docs/transportindikatorer.md).

Vid högst 700 pixlars bredd visas tabeller först när besökaren väljer **Visa som tabell**. Värden kan också läsas av direkt i tidsserierna.
