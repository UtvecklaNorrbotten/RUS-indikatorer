# PRV, PTS och Horisont Europa: källor, definitioner och drift

Uppdrag: arbetsboken **Indikatorer RUS 2026-12-02.xlsx**, Blad1, raderna 68–71 och 91–92, inklusive cellkommentarerna. Källa 1 används. Beställaren godkände den 6 december 2026 att ersätta den ursprungliga beskrivningen av Vinnovas projektmedel med Horisont Europa och att använda PRV:s nyaste årsbok om en sådan finns. PRV:s [årsbokssida](https://www.prv.se/sv/om-oss/statistik/statistikarsbok/) listar årsbok 2025 som senaste utgåva. Inga API:er används som ersättning för PDF- eller Excel-källorna.

## Levererade indikatorer och originalkontroller

| Indikator | Geografi och period | Originalvärde kontrollerat mot CSV och webbdata | Status |
| --- | --- | --- | --- |
| [3.4/4](../3.4/4/) | Norrbottens län sedan programstart 2021 | 35 078 913 euro (2023) och 54 201 263 euro (2025) | Två överlappande årsboksuppgifter |
| [3.4/5](../3.4/5/) | Alla 21 län, 2020–2025 | Norrbotten 2025: 70; årsbok 2025, avsnitt 10.3, tryckt sida 44/PDF-sida 45 | Klar; länsjämförelse |
| [3.4/6](../3.4/6/) | Alla 21 län, 2020–2025 | Norrbotten 2025: 6; årsbok 2025, avsnitt 11.1, tryckt sida 51/PDF-sida 52 | Klar; länsjämförelse, revideringar dokumenterade |
| [3.4/7](../3.4/7/) | Alla 21 län, 2014–2024 | Norrbotten 2024: 21; separata förstakällans årstabell, rad Norrbotten/kolumn 2024 | Klar för kontrollerade år; 2025 avvisad av summeringskontroll |
| [4.4/5](../4.4/5/) | Riket, Norrbotten och länets 14 kommuner, 2021–2025 | Norrbotten/hushåll/totalt 2025: 94,58 %. Flik `Hastighet län hushåll`, cell O116 = 0,9458. Nämnare F116 = 125 960 | Klar; hushåll/företag och totalt/tätbebyggt/glesbebyggt |
| [4.4/6](../4.4/6/) | Samma geografier, 2016–2024 | Norrbotten/grund 2024: 84,5699354730762 %. Flik `Yttäckning - aggregerad`, HK93 = 0,845699354730762 | Klar för exakt begärt teknikurval; grund/+8/+16 dB. 2025 kräver jämförbarhetskontroll |

PDF-sidorna för PRV och Vinnova har även granskats visuellt. Uppgifterna är ansökningar respektive **beviljade** EU-medel, inte registreringar, beviljade immaterialrätter eller utbetalningar. Varje indikators `data.csv` innehåller originalets tal eller markering, redovisat värde, enhet, källa, filversion, tabell och sida/cell. För PTS bredband ingår källans nämnare. JSON och CSV jämförs före filbyte.

## 3.4/4: vad årsboken mäter

[Horisont Europa – årsbok 2023, Vinnova](https://www.vinnova.se/publikationer/horisont-europa-arsbok-2023/) publicerades 19 april 2024. [PDF, tabell 78 på sidan 111](https://www.vinnova.se/globalassets/publikationer/2024/arsbokheu2023_tillganglig.pdf#page=111).

[Årsbok 2025, tabell 86 på PDF-sida 102](https://www.vinnova.se/globalassets/publikationer/horisont-europa-arsbok-2025.pdf#page=102) redovisar 93 deltaganden varav 10 koordinatorer. Årsboken anger början av februari 2026 i inledningen och en eCorda-leverans den 10 januari 2026 i metoden. Årsbok 2023 avser bilagans brytdatum februari 2024. Välj årsbok för att se respektive ackumulerat belopp.

Valutan är euro. Beloppet konverteras inte till kronor. Länstillhörigheten bygger enligt metodavsnittet på sidan 57 på organisationernas egna uppgifter i EU-kommissionens Deltagandeportal. Det kan vara huvudkontorets län. Antagandet att beloppet visar FoU som faktiskt bedrivs i Norrbotten kan därför vara fel: organisationer kan bedriva verksamhet i flera län.

[Beviljade medel från fyra svenska finansiärer](../3.4/4/vinnova/) omfattar Vinnova, Formas, Forte och Vetenskapsrådet från 2018 till senast avslutade kalenderår. Adressen finns kvar för tidigare inbäddningar. Varje belopp i beslutadFinansiering räknas en gång för mottagarens säteslän och planerat betalningsår. Ändringsbeslut ingår. Riket omfattar alla svenska mottagare, inklusive dem utan registrerat län. Beloppen får inte läggas ihop med Horisont Europa eftersom svenska finansiärer även fördelar samfinansierade bidrag (Vinnovas årsbok 2025, s. 21).

Kör `python scripts/uppdatera_dokumentdata.py --source=gdp --force` med GDP_VINNOVA_API_KEY, GDP_FORMAS_API_KEY, GDP_FORTE_API_KEY och GDP_VR_API_KEY i miljön. Anropen till finansieradeaktiviteter kontrolleras mot x-totalrecords, unika diarienummer och myndigheternas [tabell 1a](https://gdphub.se/csv-files). Endast aggregerade belopp sparas. Vid avvikelse lämnas tidigare data kvar.

## 3.4/5–6: PRV:s årsböcker

- [Årsbok 2025](https://www.prv.se/globalassets/dokument/statistik/statistikarsbok-2025.pdf): varumärken 10.3, tryckt sida 44/PDF-sida 45; design 11.1, tryckt sida 51/PDF-sida 52. Länstabellerna innehåller 2021–2025.
- [Årsbok 2024](https://www.prv.se/globalassets/dokument/statistik/statistikarsbok-2024.pdf): varumärken 10.3, tryckt sida 48/PDF-sida 49; design 11.1, tryckt sida 55/PDF-sida 56. Länstabellerna innehåller 2020–2024.

Varumärkestabellen anger första angivna adress för sökande med svensk adress. Designens länstabell anger inkomna ansökningar med svensk adress; dess länskarta preciserar första angivna svenska sökandeadress. Det är inte ett mått på var produkten utvecklats eller tillverkats.

De båda PDF-filerna hämtas vardera en gång per PRV-körning. Texten läses också bara en gång per fil och delas mellan indikatorerna. Tabellens titel, adressavgränsning, fem årskolumner och exakt 21 län måste stämma. Tabellen lokaliseras med rubriken, inte bara ett hårdkodat sidnummer. Sidnummer och tabellposition följer varje observation.

Den nyare årsboken gäller för överlappande år, utan summering eller dubblering. Årsbok 2024 används för 2020, årsbok 2025 för 2021–2025. Revideringar från de överlappande designåren är:

| Län | År | Årsbok 2024 | Årsbok 2025, används |
| --- | --- | --- | --- |
| Södermanland | 2022 | 8 | 1 |
| Södermanland | 2023 | 5 | 2 |
| Jämtland | 2022 | – | 0 |
| Gotland | 2022 | – | 0 |

Övriga överlappande antal stämmer. Ett streck ges inte värdet noll; uttryckligt noll i den nyare källan är däremot noll. Otydligheten om streckets innebörd gör att kvarstående streck redovisas som saknade. På sidan och i JSON finns en revisionslista. Vid senare uppdateringar får ett tidigare numeriskt värde inte bli saknat utan granskning.

Antal kan jämföras mellan län, men större län har normalt fler potentiella sökande. Länsjämförelsen är inte justerad för folkmängd och rangordnar inte innovationsförmåga.

## 3.4/7: separat patentkälla och källfel

[Svenska patentansökningar länsvis, PRV](https://www.prv.se/sv/om-oss/statistik/statistik-om-patent/lansbarometern/svenska-patentansokningar-lansvis/) innehåller årstabellen 2014–2025. Tabellen har 21 län, en rad för utländska/ej fastställt län och en totalrad. Samtliga dessa rader ingår i summeringskontrollen, även om sidorna bara jämför de svenska länen. Delårsstatistiken 2026 på överordnad sida används inte som helårsdata.

För 2014–2024 stämmer varje år mot källans totalrad. För 2025 summerar delraderna till **2 141**, medan källan anger **2 441**. Året publiceras inte i indikatorn och inga källvärden korrigeras. Om PRV rättar tabellen så att kontrollen går igenom kan året tas med vid nästa körning. Om ett redan publicerat äldre år börjar avvika avbryts hela patentuppdateringen, och senaste validerade data behålls.

Den separata årssidan preciserar inte själv hur länstillhörigheten bestäms. PRV:s årsbok 2025 beskriver sin länstabell för nationella patentansökningar som första angivna adress för sökande med svensk adress. Detta anges som PRV:s metodbeskrivning, med en uttrycklig reservation om att årssidan saknar motsvarande precisering. Årssidans notis ”uppdaterade i maj 2025” är också äldre än dess senaste årskolumn. Därför lämnas säkert uppdateringsdatum saknat i stället för att konstrueras ur hämtningsdagen.

## 4.4/5: bredband och jämförbarhet

[PTS dokument och rapporter](https://statistik.pts.se/mobiltacknings-och-bredbandskartlaggning/dokument-rapporter) länkar till [tabellbilaga hastighet 2025, version 1.1](https://statistik.pts.se/files/mobiltacknings-och-bredbandskartlaggning/mtbbk_25_tabellbilaga_hastighet_v1.1.xlsx). Bilagan innehåller historiska hastighetsuppgifter 2021–2025. Kolumnen **I närhet av 1 Gbit/s** används. Kolumnen **Har 1 Gbit/s** är ett annat mått och används inte.

För samtliga fem år används källans separata hushålls- och företagsbaser inom samma geografi och områdestyp. Hushåll avser stadigvarande bostäder med folkbokförda personer; företag avser fasta verksamhetsställen/arbetsställen. En bostad kan samtidigt vara ett arbetsställe. Grupperna adderas därför inte till en påhittad total. **Totalt** avser alla områdestyper inom respektive bas.

”I närheten” omfattar tillgång och möjlighet till efteranslutning. Fiber som redan finns eller kan anslutas till ett skäligt pris, upp till 40 000 kronor, kombineras med PTS uppskattningar runt fiberanslutna byggnader. Det är inte ett krav på ett aktivt 1 Gbit/s-abonnemang. I äldre metodbeskrivningar definieras 1 Gbit/s med gynnsamma omständigheter och minst 500 Mbit/s i bråd timme.

Granskade metodavsnitt: [metodbilaga 2024](https://statistik.pts.se/files/mobiltacknings-och-bredbandskartlaggning/pts-mobilt%C3%A4ckning-och-bredbandskartl%C3%A4ggning-2024-metodbilaga.pdf), sidor 8–9, 19–21 och 33–36, samt [metodbilaga 2025](https://statistik.pts.se/files/mobiltacknings-och-bredbandskartlaggning/mtbbk_2025_metodbilaga_v1-1.pdf), sidor 6–10. Den äldre historiska teknikbilagan noterar dessutom uttryckligen hushållsbytet 2021; den används inte som hastighetskälla.

| År | Bas, områden och metod att beakta |
| --- | --- |
| 2021 | Hushåll från folkbokföring per bostad, jämfört med bostadslägenheter som tidigare proxy. Företag är arbetsställen. Endast denna nya hushållsbas ingår i leveransen. |
| 2022 | Fiber i närhet kompletteras med byggnader inom 50 meter från en redan fiberansluten byggnad. |
| 2023 | Officiella adress-id införs i insamlingen, som fortsatt kvalitetsarbete efter att fastighetsbeteckningar fasats ut 2022. Äldre värden kan revideras. |
| 2024 | Samma grupper och grundläggande nämnardefinitioner; 2024 års metodbilaga beskriver skäligt pris och närhetsmodeller. Tätort/småort följer äldre SCB-indelning. |
| 2025 | Metodbilagan anger tätorter och småorter från 2023. En ny DBSCAN-baserad uppskattning i glesbygd kombinerar kluster och buffertar; byggnader inom 50 meter från fiber finns också med. Nämnarna uppdateras med nytt registerunderlag. |

Tätbebyggt omfattar tätorter och småorter, glesbebyggt övrig bebyggelse. Samma gruppnamn över tid garanterar därför inte samma geografiska avgränsning. Förändringar kan bero på utbyggnad, metod eller ändrade nämnare. Linjer bryts vid markerade förändringar 2022, 2023 och 2025. Ingen kommunandel medelvärdesberäknas till län eller riket; källans egna aggregerade värden används.

Bilagan har interna datumtexter med året 2025, men PTS officiella rapportsida anger publicering **13 maj 2026** för kartläggningen 2025. Webbmetadata använder den officiella publiceringen; HTTP-version och SHA-256 redovisas separat. Smågruppsmarkeringen `*` betyder att tillgång/närhet har tagits bort när nämnaren är högst 20; den lagras som saknad med kvalificering.

## 4.4/6: exakt teknikurval och metodbrott

[PTS historiska mobiltäckningsbilaga, version 1.3](https://statistik.pts.se/files/mobiltacknings-och-bredbandskartlaggning/tabelbilaga-mobilt%C3%A4ckning-1-3.xlsx), flik **Yttäckning - aggregerad**, rubrik **Yttäckning för tal 2G, 3G och 4G (exkl. 450 MHz)**, årskolumner 2016–2024. Programmet kontrollerar exakt rubrik, år och tre dämpningsrubriker före läsning. Uppgifter för en enskild operatör eller mobilmålet används inte.

Yttäckningen är operatörernas modellerade täckning, aggregerad som yta täckt av minst en operatör. Det är inte summan av operatörernas procent och säger inte att alla operatörer täcker platsen. Avgränsningen 450 MHz är ett frekvensband, inte en femte mobilgeneration. Det bandet är uttryckligen uteslutet i det valda måttet.

- **Grund/0 dB:** genomsnittlig terminal utan kroppsdämpning cirka 1,5 meter ovan mark.
- **+8 dB:** antagen kroppsdämpning, exempelvis handhållen telefon mot huvudet.
- **+16 dB:** antagen dämpning inomhus eller i fordon; inte ett löfte om uppmätt täckning i ett visst fordon.

Ytan omfattar land och mindre inlandsvatten, exklusive hav och de fyra största sjöarna. Åren 2016–2019 bygger på 250 × 250 meters rutor. Från 2020 används 100 × 100 meter. Förändringen är uttryckligen noterad i bilagans cell A2 och beskrivs i metodbilaga 2024, avsnitt 3.2, sidan 13. Linjen kopplas inte över 2019–2020. Det exakta teknikurvalet följs inom hela den valda tabellserien; det går inte att isolera effekten av upplösningsbytet från faktisk utbyggnad.

Källans `>99,99%` redovisas som gränsuppgift: `Varde=99,99`, `Kvalificering=>` och `Kallvarde=>99,99%`. Diagrammets markör ligger vid gränsen och tabell, kartetikett och CSV visar kvalificeringen. Det tolkas aldrig som ett exakt värde på 100 %. Enbart saknade markeringar blir null.

År 2025 finns i en ny bilaga med rubriken **Alla operatörer - tal - 0/8/16 db**, annan mättidpunkt (november) och ändrad struktur. Bilagans rubrik specificerar inte det gamla teknikurvalet eller 450 MHz. Metodbilaga 2025 ger inte den precisering som krävs för att säkert koppla in året i den begärda serien. Därför levereras de exakta årgångarna 2016–2024 och 2025 hålls utanför i väntan på verifiering. Nyare data får inte läggas till genom att rubriken antas betyda samma sak.

## Uppdatering och felhantering

Tre tunna källarbetsflöden återanvänder dokumentkörningen för automatisk publicering. Beställaren har uttryckligen godkänt bestående `contents: write` och `pages: write` för de tre källflödena. De körs på main, varje måndag 06.37 UTC, vid ändrad hämtningskod och vid manuell start. Samma `rus-webbdata-main`-kö används som av övriga källor. Jobbet hämtar aktuell main när det får börja.

Endast de valda indikatorernas `data.json`, `data.csv` och källans versionsfil läggs till i datacommitten. Filbytet föregås av tabell- och täckningsvalidering. Vid samtidiga ändringar av källkod eller urval avbryts publiceringen; dataändringar från andra källor kan sammanfogas med en ny aktuell main. Jobbet kontrollerar därefter de sparade JSON- och CSV-filerna mot GitHub Pages och begär vid behov en ny Pages-byggning. Befintliga källors arbetsflöden och urval behålls oförändrade.

```bash
python -m pip install -r scripts/requirements-dokument.txt
python scripts/uppdatera_dokumentdata.py --source=prv
python scripts/uppdatera_dokumentdata.py --source=pts
python scripts/uppdatera_dokumentdata.py --source=vinnova
# Ett urval utan att ändra källans gemensamma referensversion:
python scripts/uppdatera_dokumentdata.py --source=prv 3.4/5
```

HTTP HEAD kontrollerar stark ETag när den finns. Annars hämtas filen och dess SHA-256 jämförs före ombearbetning. För patentsidans HTML jämförs också normaliserat huvudinnehåll, så ändrad spårningskod eller navigationsattribut inte tvingar fram ny PDF-läsning. Ett misslyckat HEAD-anrop leder till direkt filhämtning, inte till att källan felaktigt bedöms oförändrad. Ändrad parser, geografilista, källinställning eller indikatorinställning tvingar också bearbetning. Referensversionerna finns i `.github/kallstatus/{prv,pts,vinnova}.json` och sparas först efter validerad körning av hela källans urval. I Actions sparas de tillsammans med validerade data på main.

Filer delas mellan de indikatorer som läser samma källa. Excelrubriker, mått, bas, geografikoppling, enheter, år, dubbletter, procentintervall och tidigare publicerad täckning kontrolleras. Tidigare numeriska värden får inte försvinna till null utan granskning. Oväntade årgångar avvisas tills definitionerna granskats. Misslyckad indikator behåller sina tidigare data; övriga kan sparas. Körsammanfattningen markerar misslyckandet. Versionsreferensen uppdateras inte efter en delvis misslyckad källkörning.

En ny årsfil behöver registreras efter metodgranskning; det här flödet gissar inte nya filadresser eller definitioner. Särskilt gäller detta Vinnovas ackumulerade årsböcker och PTS ändrade teknikrubriker. Efter sparning verifieras både JSON och CSV mot GitHub Pages. Ett misslyckat test eller en ändrad källkod under publiceringen markeras som fel i körningen. Inga original-PDF:er eller arbetsböcker lagras i repot.

## Samordning och granskning

Arbetet utgår från main `9731e84`. Öppna PR #3, #15 och #16 inventerades. PR #16 innehåller 3.4/3. Denna etapp har egna kataloger, parser, indikatorregister och sidmodul. Inga befintliga datafiler, SCB-urval eller 3.4/3-sidor ändras. Gemensam befintlig körning behålls oförändrad; PRV- och PTS-inställningar läggs inte in i det andra arbetets SCB-register. PR #16 har därefter sammanfogats och slutlig gren utgår från main `4a5a066`.

Validering kan reproduceras med:

```bash
python tests/dokumentdata_test.py
python tests/dokument_publicering_test.py
# Extra originalkontroller när de nedladdade originalen finns lokalt:
python tests/dokumentdata_test.py --originals /sokvag/till/original
python -m pip install playwright==1.51.0
python -m playwright install --with-deps chromium
python tests/dokument_webb_test.py --screenshots /tmp/dokumentbilder
```

Originalkontrollerna använder separata ankare för alla sex indikatorer och läser PDF-sidor och Excel-celler direkt. Skydd mot fel enhet, dubbletter, saknad geografi, ändrad Excel-måttrubrik och förlust av publicerade år testas. CSV kontrolleras för varje observation inklusive källversion och kvalificering. Webbläsartestet laddar faktiska sidor och filer från checkouten vid 1400 och 390 pixlar och provar länsjämförelse, karta till kommunserie, dimensioner, hovring, år, återställning och nedladdning. PR-kontrollen sparar skärmbilder som körningsartefakt.

Publiceringssteget körs också mot temporära lokala Git-repon med uttryckligt syntetiska testfiler. Testerna kontrollerar att bara indikatorns JSON/CSV och källstatus sparas, att samtidiga data från en annan källa bevaras och att ändrad källkod avbryter publiceringen före någon uppdatering av fjärrgrenens data. Testet använder samma shellblock som arbetsflödet och anropar inte GitHub eller Pages.
