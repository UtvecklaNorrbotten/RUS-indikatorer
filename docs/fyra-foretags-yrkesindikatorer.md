# Företags- och yrkesindikatorer, granskning 2026-12-06

Arbetsboken **Indikatorer RUS 2026-12-02.xlsx**, Blad1, raderna 52, 54, 58 och 67, har lästs inklusive källor, cellkommentarer och kolumn J. Källa 1 styr uttagen. Konkursdelen kompletteras med den separata kommun- och årstabell från Tillväxtanalys som användaren uttryckligen har godkänt.

| Indikator | Förstakälla | Period | Geografi | Oberoende kontroll mot förstakällan |
| --- | --- | --- | --- | --- |
| 3.1/1 | Svenskt Näringsliv, **Rankingresultat.xlsx**, faktor Totalranking | Filens publicerade totalranking 2009–2026 | Norrbottens 14 kommuner | Luleå 2026: plats 278. Hämtning, bearbetning, karta, omvänd rankingaxel och CSV provade lokalt. Rankingdata ingår i PR:n. |
| 3.1/3 | Tillväxtanalys, **nystartade_foretag_kvartal_kom.px** och **05_konkurser_ar_kom.px** | Nyföretagande: 2011K1–2026K2. Konkurser: 1996–2025. | Norrbottens 14 kommuner | Separata API-anrop: Luleå 2026K2, 128 nystartade företag; Luleå 2025, 53 företagskonkurser. Samma värden i webbdata och CSV. |
| 3.2/2 | SCB BAS **TAB4436**, via pxweb2r | 2020–2024 | Kommuner, Norrbottens län, riket | Luleå, handel, 2024: 67 kvinnliga och 216 manliga chefer. 67 / 283 × 100 = 23,6749116608 procent kvinnor. Båda könen kontrollerade i exporten. |
| 3.4/3 | Samma SCB-uttag | 2020–2024 | Kommuner, Norrbottens län, riket | Luleå, kvinnor 2024: 7 660 i SSYK 2 och 2 783 i SSYK 3. Båda verifierade genom separat direktuttag och CSV. |

## Källa, definition och begränsningar

### 3.1/1 – publicerad ranking och CSV

[Officiell nedladdning och användarvillkor](https://www.foretagsklimat.se/ladda-ner/).

Användaren har i uppföljningen uttryckligen bekräftat att data får delas som CSV och instruerat att exporten aktiveras. Rankingserierna ingår därför i PR:n, och publiceringsspärrarna samt kravet på en särskild repository-variabel har tagits bort.

Arbetsflödet **Svenskt Näringsliv** hämtar filens aktuella officiella länk och exporterar endast publicerad totalranking för Norrbottens 14 kommuner. Originalarbetsboken läggs inte i repot. Källangivelse och källänk följer med i CSV-exporten. Karta och tidsserie har provats med verkliga data i både mobil- och desktopbredd.

Ranking är ordningsdata: 1 är bäst, 290 sämst. Kartfärger, skala, sortering och tidsserie följer den riktningen. Tidsserien bryts vid metodändringarna 2020 och 2025. En placering kan ändras när andra kommuner förändras; måttet visar inte en absolut kvalitet. Inget enkätomdöme eller egenberäknad ranking ingår.

### 3.1/3 – nyföretagande och företagskonkurser

[Arbetsbokens kommuntabell för nyföretagande](https://statistik.tillvaxtanalys.se/PxWeb/pxweb/sv/Tillväxtanalys%20statistikdatabas/Tillväxtanalys%20statistikdatabas__Nystartade%20företag/nystartade_foretag_kvartal_kom.px/).

Tabellen innehåller kvartal, kommun och **Antal nystartade företag**. Den saknar konkurser, bransch och läns-/rikstotal. Arbetsbokens kommentar om ett möjligt läns- och branschuttag ändrar inte förstakällan. Nyföretagandet visas under rubriken **Nystartade företag per kvartal**. Inga årsserier eller totaler konstrueras ur kvartalen.

Av användaren godkänd komplettering: [**Konkurser per år 1996-, efter kommun**, 05_konkurser_ar_kom.px](https://statistik.tillvaxtanalys.se/PxWeb/pxweb/sv/Tillväxtanalys%20statistikdatabas/Tillväxtanalys%20statistikdatabas__Konkurser%20och%20offentliga%20ackord/05_konkurser_ar_kom.px/). Den omfattar företagskonkurser, inklusive enskilda näringsidkare. Variabel **0 – Antal konkurser** hämtas; **Antal anställda berörda av konkurser** ingår inte. Årsserien visas på **3.1/3/konkurser/** med egen karta, tidsserie och CSV. Tydliga länkar växlar mellan kvartals- och årsvyn.

Källans API för båda tabellerna returnerar för närvarande det ogiltiga uppdateringsdatumet `9999-12-31T22:59:59Z`. Detta ersätts med saknat datum, aldrig med hämtningsdatum. Om källan rättar datumet används det automatiskt. Veckovis datahämtning behövs eftersom metadatan inte kan visa revideringar. Prickar och saknade uppgifter bevaras som `null` i JSON och tomma värdeceller i CSV; redovisade nollor förblir noll.

### 3.2/2 och 3.4/3 – samma BAS-tabell

[SCB TAB4436](https://statistikdatabasen2.scb.se/sv/table/TAB4436) har exakt arbetsbokens titel: anställda med arbetsplats i regionen (dagbef), efter region, treställig SSYK 2012, grov SNI2007 och kön, baserat på BAS. Metadata verifierar tabell-id, innehållskod `000006XZ`, två kön, 16 branschgrupper och åren 2020–2024. [SCB:s benämningar för SSYK](https://ssyksok.scb.se/SsykSok/) används.

`r/hamta_bas_yrken.R` hämtar bara treställiga koder som börjar med 1, 2 eller 3. Det finns 30, 29 respektive 20 sådana koder i verifierad metadata. Ett uttag per år hålls under cellgränsen och återanvänds mellan indikatorerna i samma R-process. Överordnade koder blandas inte in.

Chefer summeras inom samma år, region, bransch och kön. Nämnaren är kvinnor plus män i exakt samma grupp. Saknas en enda yrkesuppgift blir könssumman saknad; om någon könssumma saknas visas ingen andel för något av könen. Noll chefer ger ingen redovisad andel.

SSYK 2 och 3 redovisas separat med benämningarna **Yrken med krav på fördjupad högskolekompetens** respektive **Yrken med krav på högskolekompetens eller motsvarande**. Alla ömsesidigt uteslutande branschgrupper, inklusive okänd verksamhet, ingår. Kön hålls åtskilda. Måttet gäller yrkets kompetenskrav; det bevisar inte en viss faktisk utbildning eller innovationsnivå. Detta bemöter också invändningen i arbetsbokens kommentar på rad 67.

SCB:s metodnoter visas på båda sidor: åldrar 16–64 år 2020–2022, därefter 16–69 år och modellimputerade yrken från 2023. Företagarindelningen ändrades 2024. Nordiska inkomsttagare ingår inte. Linjer bryts 2023 och 2024 för att inte dölja jämförbarhetsproblemen. Källans uppdateringsdatum är 2026-01-16.

## Provkörning och samordning

Samtliga hämtningar har körts i R med verkliga data, inklusive befintlig validering och kompakt JSON-export. Rankingdata ingår i leveransen efter användarens bekräftelse. SCB-uttaget använder den version av pxweb2r som det befintliga arbetsflödet redan låser till. En andra SCB-körning verifierade att oförändrad metadata hoppar över datahämtningen.

- `Rscript tests/fyra-indikatorer-berakning.R`: syntetiska exempel för korrekta nämnare, saknade delar, nollnämnare och separata SSYK-grupper.
- `python tests/fyra-indikatorer-kallkontroll.py`: oberoende små API-uttag, samt separat hämtning av officiell ranking-Excel.
- `python tests/fyra-indikatorer-webb.py`: Chromium, 1400 och 390 px; kartklick till tidsserie, jämförelser, fullständig avstämning av valda CSV-rader mot webbdata, inversion av rankingaxeln, tabell vid hovring och ingen horisontell överströmning. Rankingfilen måste finnas för att testet ska godkännas. Skärmbilder har granskats. Konkursserien innehåller 64 sekretessmarkerade eller saknade celler i det verifierade uttaget; dessa bevaras som luckor och tomma CSV-värden.
- R- och JavaScript-syntax samt YAML har kontrollerats. Den generella R-skriptvalidatorn förväntar sig direkta SCB-anrop i varje målbildsskript; här ligger anropet avsiktligt i den gemensamma hjälparen. Webbdatasetens schema följer befintliga webbskript, utan de Power BI-specifika kolumnerna Variabel/Variabel_kort.

Utgångspunkt är main `9731e84`. Öppna PR #3 och #15 har inventerats. PR #15 har provsammanfogats utan konflikter. PR #3 har redan konflikter med oförändrad main; dess äldre gemensamma diagramändringar ingår inte här. Nya registerposter hålls i egna block, separerade från #15:s tillägg. Inga befintliga indikatorers konfiguration eller data ändras. Diagramkomponenternas nya rankingbeteende är valbart och lämnar ordinarie skalor oförändrade; detta ingår i regressionstestet.

SCB använder befintligt källflöde. Tillväxtanalys hämtar båda företagsserierna med en gemensam PxWeb-hjälpare. Två tunna arbetsflöden för Tillväxtanalys och Svenskt Näringsliv anropar den befintliga gemensamma kö-, validerings-, spar- och Pages-körningen. Rankingflödet är aktiverat. De nya sidorna publiceras först efter att PR:n sammanfogats; denna etapp sammanfogar inte till main.
