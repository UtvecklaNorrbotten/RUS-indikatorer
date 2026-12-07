# Migrering av Power BI för 2.1/3, 2.2/5 och 2.3/2

Numreringen följer Blad1 i `Indikatorer RUS 2026-12-02.xlsx`, rad 32, 40 respektive 44. Power BI-filerna innehåller ett inbyggt linjediagram för 2.1/3 och 2.3/2 samt ett inbyggt grupperat stapeldiagram för 2.2/5. Rapportfilerna innehåller inga Deneb-specifikationer. DAX-måtten i linjediagrammens teckenförklaringar ger text för streckstilar. Statistiken hämtas från källornas publicerade andelar vid samma geografi, kön och år.

| Indikator | Original | Ny webbsida |
| --- | --- | --- |
| 2.1/3 Gymnasiebehörighet efter årskurs 9 | [Publicerad indikator](https://utvecklanorrbotten.se/om-regional-utveckling/norrbottensstrategin/statistik-analys/statistik-ett-larande-och-attraktivt-lan/ett-dynamiskt-system-for-kompetensforsorjning/#gymnasiebehorighet) · [Power BI](https://app.powerbi.com/view?r=eyJrIjoiZGZjYmYwMDktMmM0Ni00NGE0LWI3OTAtZWIzYjc3YTRkYWIxIiwidCI6ImE2NzUyMGYyLTNlNTItNGU4Yy05MzJjLTczNTYwZTg5NTYxMCIsImMiOjh9&pageName=d8490ca3453fd02d0344) | [Webbsida](../2.1/3/) |
| 2.2/5 Långtidsarbetslösa | [Publicerad indikator](https://utvecklanorrbotten.se/om-regional-utveckling/norrbottensstrategin/statistik-analys/statistik-ett-larande-och-attraktivt-lan/ett-jamstallt-och-inkluderande-arbetsliv/#langtidsarbetslosa) · [Power BI](https://app.powerbi.com/view?r=eyJrIjoiY2VmNDQ5OGQtNTk4YS00OTBmLThkYWQtZmQwYWM2ODVlMzZlIiwidCI6ImE2NzUyMGYyLTNlNTItNGU4Yy05MzJjLTczNTYwZTg5NTYxMCIsImMiOjh9&pageName=d8490ca3453fd02d0344) | [Webbsida](../2.2/5/) |
| 2.3/2 Elever som fullföljt gymnasieutbildning inom fyra år | [Publicerad indikator](https://utvecklanorrbotten.se/om-regional-utveckling/norrbottensstrategin/statistik-analys/statistik-ett-larande-och-attraktivt-lan/livslangt-larande-for-kompetens-och-utveckling/#gymnasieexamen_4ar) · [Power BI](https://app.powerbi.com/view?r=eyJrIjoiZTE4M2E3ZmItNjNmNi00NGU4LTk1ODYtM2M0MTUwNGQ3MmMxIiwidCI6ImE2NzUyMGYyLTNlNTItNGU4Yy05MzJjLTczNTYwZTg5NTYxMCIsImMiOjh9&pageName=d8490ca3453fd02d0344) | [Webbsida](../2.3/2/) |

## Källor och urval

- **2.1/3.** SCB:s Registerdata för integration via `pxweb2r`. TAB1804/AA00037B för kommun, TAB1807/AA0003DZ för län och TAB1813/AA0003D2 för riket. Län och riket hämtas för samtliga födelseregioner. Måttet följer elevens folkbokföring, från 2010 vid utgången av året före avgångsåret. Från 2011 räknas behörighet till minst ett nationellt program. Gymnasiereformen 2011 ger ett tidsseriebrott. Kommununderlaget i PBIX har även ett treårigt glidande medelvärde. Det publicerade diagrammet använder årsandelarna.
- **2.2/5.** Kolada N03946. Arbetsförmedlingens årsmedelvärde för öppet arbetslösa och deltagare i program med aktivitetsstöd i minst sex månader divideras med arbetskraften enligt BAS. Båda avser åldern 18–65 år. Arbetskraften beräknas som ett årsmedel av rullande månadsmedelvärden med tre månaders förskjutning. Koladas andelar hämtas direkt.
- **2.3/2.** Kolada N17461. Andelen av dem som började gymnasiet fyra år tidigare och tog examen inom fyra år, inklusive introduktionsprogram. Geografin följer hemkommunen. Elever utan svenskt personnummer vid utbildningens början ingår ej. Från 2021 exkluderas IB-elever. Kommentaren på rad 44 föreslår ett annat mått för 20-åringar. Det befintliga examensmåttet används här.

Alla sidor öppnas med Norrbotten och riket, uppdelat på kvinnor och män. Geografifiltret ger tillgång till Norrbottens 14 kommuner. Könsfiltret ger även tillgång till källans totalrad. Källornas saknade och sekretesskyddade värden lagras som `null`. Linjerna bryts där det saknas ett värde i en serie. Kolada saknar observationer för Norrbottens län i 2.3/2 för 2025 och 2026. Riket och kommunerna visas enligt sin egen täckning.

## Kontroller

De tre publicerade Power BI-diagrammen granskades i webbläsaren. De nya sidorna testades vid 1200, 390 och 320 pixlars bredd samt i en iframe med separat origin. Testen omfattade standardurval, byte till kommun och kön, avmarkering, val av år och CSV-nedladdning.

### Kontroll mot PBIX

| Indikator | Numeriska värden som stämde | Saknade värden som stämde | Kontrollvärden för Norrbotten, kvinnor/män |
| --- | ---: | ---: | --- |
| 2.1/3 | 1 159 | 137 | 2023: 85,2 / 86,8 % |
| 2.2/5 | 96 | 0 | 2024: 2,109493 / 2,331962 % |
| 2.3/2 | 474 | 6 | 2024: 77,086614 / 74,358974 % |

Jämförelsen använder alla rader i relevanta PBIX-tabeller för år, geografi och kön, inklusive totalraden. Webbdata omfattar 1997–2023 för gymnasiebehörighet, 2023–2025 för långtidsarbetslöshet och 2015–2026 för gymnasieexamen.

SCB kontrollerar ändrad metadata före hämtning. Kolada kontrollerar KPI-metadata och hämtar observationerna veckovis, eftersom metadata för de två KPI:erna saknar ett tillförlitligt datum för senaste uppdatering.
