# Målbild 4.3 – Hållbara och säkra transporter

## Indikatorer

| Indikator och definition | Källa och dataset | År och geografi | Dimensioner och datum | Visualisering |
| --- | --- | --- | --- | --- |
| 1. Fossiloberoende personbilar. Andel av det totala antalet personbilar som enligt Koladas definition har möjlighet att använda de angivna alternativa drivmedlen. | Kolada U00501, Miljöfordon Sverige. `Fossiloberoende_personbilar.parquet`. | 2020–2025 i den granskade PBIX-filen. Norrbottens 14 kommuner, länet och riket. | År och geografi. Fältet `Kon` innehåller enbart Totalt. Metadata för den granskade filen anger 2026-04-21 som planerat källdatum. | Tidigare publicerad. PBIX-filen har en sida för län och riket och en sida för kommuner. |
| 2. Utsläpp av växthusgaser från inrikes transporter, ton CO₂e. | [Nationella emissionsdatabasen, SMHI](https://www.smhi.se/data/luftkvalitet/nationella-emissionsdatabasen). `Utsläpp_transport.parquet`. | 1990, 2000, 2005, 2010, 2015 och 2020–2024. Norrbottens 14 kommuner, länet och riket. | År, geografi och elva undersektorer samt Transporter totalt. Rapportdatum 2026-05-12. | Tidsserie och kommunkarta. |
| 3. Rapporterade skadade i de tre utvalda olyckstyperna, antal personer. | [Transportstyrelsens regionala och nationella årsstatistik från Strada](https://www.transportstyrelsen.se/sv/om-oss/statistik-och-analys/statistik-inom-vagtrafik/olycksstatistik/statistik-over-vagtrafikolyckor/). `Vägtrafikolyckor.parquet`. | 2007–2025. Norrbottens län och riket. | År, geografi, tre olyckstyper och tre skadegrader med separata totaler. Båda årsfilernas källdatum är 2026-06-01. | Tidsserie med filter och jämförelselägen för olyckstyp respektive skadegrad. |

Analysfilerna innehåller även standardkolumner för regionkod, Koladakod, län, kortnamn, geografityp samt fullständigt och kort indikatornamn. Webbexporten använder år, regionkod, geografins namn, analysdimensionerna och värdet.

## Vad Power BI-filen visar

- Rapportsidorna innehåller två Deneb-visualer i Vega-Lite, sidknappar och metadatakort för fossiloberoende personbilar. Båda sidorna har en 1280 × 720-layout. Rapportdefinitionen innehåller ingen separat mobilvy, inga kartvisualer och inga sid- eller visualdefinitioner för indikator 2 eller 3.
- Den lokala datamodellen innehåller de tre analystabellerna och metadata. Den innehåller ett eget DAX-mått, `Senast uppdaterad`, som hämtar ett entydigt `Tillganglighetsdatum` i filterkontexten. De beräknade kolumner som kunde läsas hör till Power BI:s datumtabeller. De två aktuella indikatorerna har inga egna DAX-mått eller definierade rapportinteraktioner i den bifogade filen.
- De tidigare försöken använde närmaste års observationer, en vertikal hovringslinje, en gemensam värdetabell och klick för att framhäva en serie. För utsläppen diskuterades tolv serier och geografiskt urval via karta eller sidfilter. För olyckorna låg serier med starkt olika nivåer på samma axel. När påkörning och fall visas samtidigt kan de mindre serierna bli svåra att följa. De ursprungliga specifikationerna för de två försöken saknas i den bifogade PBIX-filen, så ett enskilt Deneb- eller korsfiltreringsfel går inte att verifiera där.
- Underlaget för utsläpp innehöll bara Norrbottens län och dess kommuner. Den regionala Strada-filen saknade en nationell tidsserie och underlaget hade enbart länsrader. Rikets värden läses nu från de två nationella originalfilerna. Stradas nationella tabell och en summering av de regionala raderna gav en differens på en måttligt skadad i cykel-mopedolyckor år 2020. Den nationella källans värde används.

## Struktur för fler indikatorer

| Alternativ | Avvägning |
| --- | --- |
| Ett R-skript per målbild | Passar när indikatorer delar en hämtning och samma uppdateringscykel. Ett källfel kan stoppa alla resultat från samma skript. |
| Ett R-skript per indikator | Förenklar oberoende körning och felsökning av egna källor. Indikatorer med samma källdata behöver en gemensam hjälptabell eller delad hämtning för att undvika dubbelarbete. |
| Enbart generella funktioner och konfigurationer | Effektivt för standardiserade källor och samma bearbetning. Källspecifik Excel-tolkning och statistiska beräkningar blir mindre tydliga om de uttrycks som konfiguration. |
| Gemensam körning med fristående dataset och konfigurerade webbvyer | Rekommenderad grund. En hämtning och beräkning per självständigt dataset, med gemensamma hjälptabeller när flera resultat bygger på samma indata. En eller flera visualiseringar kan läsa samma publicerade dataset. |

`main.R` laddar projektets hjälpfunktioner och regiontabell, uppdaterar hjälptabeller och kör målbildsskripten i separata miljöer. Det fortsätter med nästa skript vid ett fel i datahämtning eller bearbetning. Namnen i skriptens returvärden styr Parquet-filernas namn. `main.R` skriver dessutom separata metadatafiler och sammanställer `Dataset_metadata.parquet` för Power BI. Befintliga uppdateringskontroller används där källan erbjuder en metadatafråga, som för PxWeb. SMHI- och Strada-datumen läses ur arbetsböckerna vid hämtningen.

Webben använder statiska HTML-sidor, JavaScript-moduler och SVG. Det ger liten kod för vanliga tidsserier och kartor, styrbar layout i Umbraco och möjlighet att ladda ned figurerna som vektorgrafik. Vega-Lite passar framtida figurer där en deklarativ specifikation förenklar arbetet. D3 kan användas för specifika behov som projektion eller specialinteraktion. React ger större nytta när flera avancerade komponenter måste dela state, och Plotly är ett alternativ när en indikator behöver diagramtyper som saknas i de gemensamma komponenterna.

Kommungeometrierna är byggda från SCB:s [RegSO 2025](https://www.scb.se/vara-tjanster/oppna-data/oppna-geodata/regso/). RegSO-ytorna slogs ihop per kommunkod i SWEREF 99 TM. Gemensamma gränser förenklades för webben med bibehållna polygoner, hål och sammanhängande täckning. Kartan visar absoluta värden per kommun och samma skala inom valt år och undersektor.

## Dataflöde

1. RUS-projektets `main.R` kör skripten och sparar analysdata och källmetadata.
2. Webbexporten läser bara dataset och kolumner som anges i webbens konfiguration. Den kontrollerar geografier, nycklar och värden, och för över källans tillgänglighetsdatum när det finns. Datumet för hämtningen används aldrig som uppdateringsdatum.
3. De validerade JSON-filerna granskas och publiceras via GitHub. Gränssnittet hämtar samma filer för diagram, karta och export.
4. Umbraco bäddar in sidorna var för sig. Den faktiska iframe-höjden styrs av Umbracos modul.

Vid jämförelse som index sätts båda serierna till 100 vid det första gemensamma året med positiva värden. Absoluta nivåer kan väljas separat. Tolka Strada-tidsserier med hänsyn till ändrad rapportering och bortfall. För utsläppen markeras de faktiska källåren.
