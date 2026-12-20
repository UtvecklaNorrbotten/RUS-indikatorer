# Fem RUS-indikatorer: källgranskning och verifiering

Granskad den 5 december 2026 mot **Indikatorer RUS 2026-12-02.xlsx**, Blad1, raderna 6, 45, 46, 77 och 89. Värden, källtexter och cellkommentarer har lästs. Dessa fem källceller saknade klickbara hyperlänkar i arbetsboken; motsvarande namngivna förstakällor har identifierats hos utgivarna. Kommentaren på rad 89 anger att historiken är besvärlig att hämta.

Arbetet utgår från `main` vid `9731e84c37a6030ed666bdf6434137cbb39aabc2`. README och hela repo-trädet har inventerats; ingen AGENTS.md finns i repot. Öppen PR #3 gäller äldre jämförelseändringar för målbild 1.2. Den andra etappens 2.3/1, 3.2/2 och 3.4/3 ändras inte här. 2.3/3–4 fanns redan på main efter PR #14 och återanvänds.

## Källa, tabell och täckning

| Indikator | Förstakälla och faktiskt underlag | År som ingår | Geografi i webbexporten |
| --- | --- | --- | --- |
| 1.1/5 | [RF: LOK-stöd per område](https://www.rf.se/forskning-och-statistik/statistik/lok-stod-per-omrade), `Antal LOK-deltagare per 100 invånare, år YYYY.xlsx`, fliken **Tabell Kommun** (2022: **Tabell kommun**) | 2021–2024 | Norrbottens 14 kommuner |
| 2.3/3 | [SCB TAB6614](https://statistikdatabasen2.scb.se/sv/table/TAB6614), publicerade andelar, `0000002A`, `00000811`, `00000812`, `0000081T` | Avgångsläsår 2013/14–2023/24, med olika sista möjliga år beroende på uppföljning | Norrbottens 14 kommuner, länet och riket |
| 2.3/4 | [SCB TAB4474](https://statistikdatabasen2.scb.se/sv/table/TAB4474), `ContentsCode=000006YC`, `Studieforbund=TOTFORB` | 2020–2025 | Norrbottens 14 kommuner, länet och riket |
| 4.2/1 | [Kolada API v3](https://api.kolada.se/v3/kpi/N07710,N07711,N07712,N07713), **N07710, N07711, N07712, N07713** | 2023–2025 | Norrbottens 14 kommuner, med saknade celler |
| 4.4/3 | [Energimyndigheten: Energistatistik för flerbostadshus](https://www.energimyndigheten.se/statistik/officiell-energistatistik/tillforsel-och-anvandning/energistatistik-for-flerbostadshus/), **T3.9** i 2023 och 2024 års arbetsböcker | 2023, 2024 | Samtliga 21 län och riket |

Inga alternativa källor har använts. RF:s kommunandelar har inte räknats om med en egen befolkningskälla. Energimyndighetens användning för 4.4/3 är arbetsbokens förstakälla på den raden; Energiluppen används inte.

## 1.1/5: vad räknas och hur knyts deltagarna till kommunen?

RF räknar individer 7–25 år som deltagit i minst en aktivitet som beviljats LOK-stöd under året. Folkbokföringsadressen styr geografisk tillhörighet. Nämnaren avser personer i samma ålder och kön den 31 december. Måttet är deltagande, inte ett register över föreningsmedlemskap eller antal aktivitetstillfällen.

De färdiga kommunnyckeltalen för Totalt, Flickor och Pojkar läses direkt. I webbgränssnittet benämns könskategorierna Totalt, Kvinnor och Män. RF:s publicerade heltal behålls. RegSO-andelar summeras eller medelvärdesberäknas inte för att skapa kommunvärden. Arbetsböckerna innehåller inte ett motsvarande färdigt läns- eller riksnyckeltal; dessa jämförelser erbjuds därför inte. Det är inte möjligt att beräkna dem korrekt som ett ovägt medelvärde av kommunandelarna.

Inventeringen omfattade repo-trädet, den bifogade `main(6).R` och `Dataset_metadata(2).parquet`. Ingen LOK-bearbetning eller LOK-post fanns där. Huvudskriptets lokala sökväg till målbildsskripten innehöll inga bifogade filer att återanvända. Hämtningen använder därför RF:s egna kommunvärden direkt. RF:s källsida läses vid varje körning för att upptäcka nya årsarbetsböcker.

## 2.3/3: lika lång uppföljning och ytterligare uppdelningar

TAB6614 innehåller både bostads- och skolgeografi. Urvalet använder **B** för bostadens läge. Boendekommunen mäts den 31 december under avgångsläsåret, enligt SCB:s fotnot; exempelvis december 2017 för avgångsläsåret 2017/18.

Andelarna avser övergång inom **1, 3, 5 respektive 10 år**. Tre år är förvalt. Varje tidsserie använder samma uppföljningstid för samtliga årskullar. Årskullar utan avslutad uppföljning visas inte som noll. Avgångsläsår och uppföljningstid står i figuren och följer med i CSV. Eftergymnasial utbildning omfattar högskola, yrkeshögskola, särskild kurs på folkhögskola samt konst- och kulturutbildningar. Uppgifterna är nettoräknade över utbildningsformerna.

Alla tre ytterligare uppdelningar finns i förstakällan och erbjuds nu:

- Behörighet: totalt, behörig respektive ej behörig till högskolan.
- Gymnasieprogram: samtliga program, publicerade programgrupper och enskilda program.
- Genomsnittlig betygspoäng: totalt, fem betygsintervall samt uppgift saknas. International Baccalaureate ingår inte i betygsuppdelningen enligt SCB.

Andelar hämtas direkt från SCB. De räknas inte om från små röjandeskyddade antal. Källans sekretess- och ej tillämpliga värden bevaras som saknade. Metadata är daterad 2026-05-26.

## 2.3/4: unika personer och publicerade totaler

Urvalet använder folkbokföringsregion, inte verksamhetsregion. Folkbokföringen mäts den 31 december respektive år. Både ledare och deltagare ingår. Personer som avlidit eller utvandrat under året ingår inte.

SCB:s [redovisning av unika deltagare efter studieförbund](https://www.scb.se/hitta-statistik/statistik-efter-amne/utbildning-samt-forskning-inom-hogskolan/folkbildning/studieforbundsstatistik/pong/tabell-och-diagram/deltagare-i-folkbildning-2025--studieforbund/) innehåller separata totaler över förbund och verksamhetsformer. En person kan förekomma i flera delgrupper, men totalen hämtas som en egen publicerad cell. **TOTFORB** används för alla förbund och **TOT** som förvald verksamhetsform. Ingen egen summering görs över dessa dimensioner. Därmed behålls källans nettoräkning i totalen.

Kön, åldersgrupp och utbildningsnivå kan väljas i de kombinationer SCB redovisar. Den befintliga hämtningen använder källans breda åldersgrupper 0–12, 13–19, 20–24, 25–44, 45–64 och 65+, samt samtliga åldrar. Utbildningsuppgifter saknas för vissa unga åldrar. Ogiltiga kombinationer döljs i filtren; saknade värden i ett giltigt urval förblir saknade. Metadata är daterad 2026-04-30.

## 4.2/1: laddpunkt är källans enhet

| Kolada-ID | Kategori | Metadata om kapacitet |
| --- | --- | --- |
| N07710 | Normalladdare, antal | Upp till 50 kW |
| N07711 | Snabbladdare, antal | 50–150 kW |
| N07712 | Supersnabbladdare, antal | Över 150 kW |
| N07713 | Totalt antal | Källans publicerade summa av kategorierna |

Kolada avser offentligt tillgängliga kontakter där ett fordon kan laddas, med både offentliga och privata ägare. Rubrik, diagram och CSV använder därför **laddpunkter**, inte laddstolpar. Effektgränserna återges som de står i Koladas metadata; de används inte för att klassificera egna observationer.

Alla fyra KPI:er finns för 2023–2025, men enskilda celler saknas. För totalen 2025 saknas Kalix, Överkalix och Övertorneå. Även vissa äldre kommun- och kategorivärden saknas. Publicerad nolla behålls som noll; tomma och raderade värden blir `null` och tomma värdeceller i CSV. Inga nollor eller jämförelsetal för län/rike konstrueras från ofullständiga kommunuppgifter.

KPI-metadata läses före datahämtning. Kolada hämtas ändå vid varje körning eftersom nästa planerade publicering inte är en versionsangivelse för redan publicerade värden.

## 4.4/3: area, enheter och jämförbarhet

Filer som används:

- [fbh_2023_tabellverk_slut.xlsx](https://www.energimyndigheten.se/globalassets/statistik/officiell-statistik/statistikprodukter/energistatistik-i-flerbostadshus/tabeller/fbh_2023_tabellverk_slut.xlsx?download=1)
- [fbh2024_tabellverk_slut.xlsx](https://www.energimyndigheten.se/globalassets/statistik/officiell-statistik/statistikprodukter/energistatistik-i-flerbostadshus/tabeller/fbh2024_tabellverk_slut.xlsx?download=1)

T3.9, **faktisk användning**, kolumn E och G används för båda åren. Kolumnerna för temperaturkorrigerad användning blandas inte in. 2024 års osäkerhetskolumner F och H läses inte som punktskattningar. Källans MWh per lägenhet multipliceras med 1 000 till kWh per lägenhet. kWh/m² behålls utan omräkning.

Nämnaren är källans uppvärmda area, **inklusive lägenheter, lokalytor och varmgarage**, enligt T3.4, fotnot 1. Kontroll med T3.16/T3.4 för Norrbotten 2023 ger samma kWh/m² som T3.9. Arean ska inte benämnas Atemp.

2023 är en modellskattning baserad på 2022 års undersökning, framskriven för väder och byggnadsbestånd. Den tar inte hänsyn till utförda effektiviseringar eller konverteringar i samma byggnader. 2024 bygger på en ny enkät och ett ändrat urval från lägenhetsregistret. Källan anger att ändringen förbättrat skattningen av boarea och påverkar jämförbarheten bakåt. De två åren redovisas därför som **separata länsjämförelser** med valbart år och metodnot, med 2023 som startläge. En skillnad mellan åren kan inte utan vidare tolkas som en effektiviseringsvinst.

Äldre årsarbetsböcker finns länkade hos källan. Uttagsförsöken för 2021–2022 gav HTTP 403 och Energimyndighetens statistikdatabas gav HTTP 503 vid denna granskning. Därför har inga länsvärden för dessa år eller databasens senare år lagts till utan verifiering. Källsidan anger att referensår från 2025 bara redovisas i statistikdatabasen. Flödet bevakar nu de verifierade filerna 2023–2024; nya år behöver verifieras innan `files` utökas.

## Verifiering med verkliga data

| Indikator | Kontrollurval | Värde i förstakälla och webbdata/CSV |
| --- | --- | --- |
| 1.1/5 | Luleå 2024, totalt 7–25 år | 46 deltagare per 100 invånare |
| 2.3/3 | Norrbottens län, 2020/21, inom 3 år, totalt kön/program/behörighet/betyg | 38,4 procent |
| 2.3/4 | Norrbottens län 2025, totalt förbund/verksamhet/kön/ålder/utbildning | 15 433 personer |
| 4.2/1 | Luleå 2025, N07713 | 388 laddpunkter |
| 4.4/3 | Norrbottens län 2023, faktisk användning | 147,174098544058 kWh/m²; 14 108,7450858794 kWh/lägenhet |

SCB-värdena har kontrollerats med separata små `pxweb2r`-uttag. RF:s Excelceller, Koladas råa API-svar och Energimyndighetens Excelceller har lästs separat och jämförts med packad JSON. Därefter har samtliga fem verkliga CSV-nedladdningar från webbläsaren granskats och jämförts med samma kontrollurval. Diagram och tabeller använder samma underliggande värden; visningsformatering avrundar till högst två decimaler, medan exakt precision finns kvar i CSV. De tre saknade kommuntotalerna för laddpunkter 2025 är tomma i den nedladdade CSV-filen.

Hämtning och export har körts med `r/uppdatera_webbdata.R` för SCB, RF, Kolada och energi. En andra körning har bekräftat att oförändrade SCB-, RF- och energiversioner hoppar över datahämtningen. Filversionerna sparas först efter validerad export. RF använder Last-Modified tillsammans med Content-Length; energifilerna har ETag.

Sidorna har kontrollerats i Chromium med desktopbredd cirka 1348 px samt i separata 390 px breda ramar. Samtliga fyra kommunkartor innehåller 14 kommuner. Kartklick byter till vald kommuns tidsserie. Könsfilter, byte av energimått och år, tabellvärden och CSV har kontrollerats. Ingen horisontell sidöverströmning upptäcktes. R- och JavaScript-syntax samt arbetsflödenas YAML har validerats. `tests/fem-indikatorer.cjs` gör motsvarande automatiska webbläsarkontroll i PR-arbetsflödet.

## Sammanfogning och drift

Denna etapp ändrar inga generella diagram- eller kartkomponenter. Energins länsjämförelse ligger i en egen modul. Gemensamma indikator- och källregister utökas med separata poster; andra indikatorers innehåll och formatering behålls. Konfigurationsfilens cacheversion följer sidmodulens versionsparameter; detta förhindrar att nya datapaket med betygsdimensionen kombineras med en äldre cachad konfiguration. Den andra etappens rader i registren ska behållas om den sammanfogas först. Ingen ändring av 2.3/1, 3.2/2 eller 3.4/3 behövs för att använda dessa fem indikatorer.

SCB och Kolada återanvänder befintliga källarbetsflöden. RF och energistatistiken har egna tunna anrop till samma gemensamma validerings-, kö- och publiceringsflöde. Inga nya secrets behövs. Ingen manuell uppladdning behövs för de verifierade underlagen. PR-kontrollen läser grenens data och publicerar inget till main eller GitHub Pages.
