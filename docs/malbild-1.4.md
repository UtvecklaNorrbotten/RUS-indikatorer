# Målbild 1.4 · Hälsa och välmående genom hela livet

[Utveckla Norrbottens publicerade indikatorsida](https://utvecklanorrbotten.se/om-regional-utveckling/norrbottensstrategin/statistik-analys/statistik-en-tillvaro-full-av-mojligheter/halsa-och-valmaende-genom-hela-livet/). Indikatorordningen följer Blad1, raderna 25–28 i arbetsboken från 2026-12-02.

| Indikator | Power BI-original | Webb | Uttag och avgränsning |
| --- | --- | --- | --- |
| 1.4/1 Medellivslängd | [Medellivslängd län](https://app.powerbi.com/view?r=eyJrIjoiOWMyNjIyNGYtZjQxNy00ZjQ4LWIzYWMtNDZjYzZkODhiODlhIiwidCI6ImE2NzUyMGYyLTNlNTItNGU4Yy05MzJjLTczNTYwZTg5NTYxMCIsImMiOjh9&pageName=d8490ca3453fd02d0344) | [Tidsserie](../1.4/1/) | SCB TAB4394, 0-åringar och båda könen. Riket, Norrbottens län och länets 14 kommuner. Femårsperioder från 1998–2002. Slutåret visas på axeln och hela perioden i tabell och CSV. |
| 1.4/2 Föräldrapenning | [Föräldrapenning](https://app.powerbi.com/view?r=eyJrIjoiOWMyNjIyNGYtZjQxNy00ZjQ4LWIzYWMtNDZjYzZkODhiODlhIiwidCI6ImE2NzUyMGYyLTNlNTItNGU4Yy05MzJjLTczNTYwZTg5NTYxMCIsImMiOjh9&pageName=8c2e11bdbad9d2f0afe7) | [Tidsserie](../1.4/2/) | Kolada N00942. Kvinnors andel av samtliga uttagna nettodagar i vald geografi. Norrbotten, länets kommuner och riket. Diagram från 2010 enligt originalfiltret. |
| 1.4/2 VAB | [VAB](https://app.powerbi.com/view?r=eyJrIjoiOWMyNjIyNGYtZjQxNy00ZjQ4LWIzYWMtNDZjYzZkODhiODlhIiwidCI6ImE2NzUyMGYyLTNlNTItNGU4Yy05MzJjLTczNTYwZTg5NTYxMCIsImMiOjh9&pageName=a223dc92a6fe68b3bc5d) | [Tidsserie](../1.4/2/vab/) | Kolada N00944. Samma geografi och nämnare avgränsad till tillfällig föräldrapenning vid vård av barn. Diagram från 2017 enligt originalfiltret. |
| 1.4/3 Ohälsotalet | [Ohälsotalet](https://app.powerbi.com/view?r=eyJrIjoiOWMyNjIyNGYtZjQxNy00ZjQ4LWIzYWMtNDZjYzZkODhiODlhIiwidCI6ImE2NzUyMGYyLTNlNTItNGU4Yy05MzJjLTczNTYwZTg5NTYxMCIsImMiOjh9&pageName=a24e9246e52675c76c75) | [Tidsserie](../1.4/3/) | SCB TAB1767, mått AA00038G och kön i Bakgrund, för länets 14 kommuner. TAB1768, mått AA0003CO, bakgrund `tot20-64` och kön i Kon, för samtliga 21 län enligt originalets länsuttag. |
| 1.4/4 UVAS | [Unga som varken arbetar eller studerar](https://app.powerbi.com/view?r=eyJrIjoiOWMyNjIyNGYtZjQxNy00ZjQ4LWIzYWMtNDZjYzZkODhiODlhIiwidCI6ImE2NzUyMGYyLTNlNTItNGU4Yy05MzJjLTczNTYwZTg5NTYxMCIsImMiOjh9&pageName=fc29261536119443db06) | [Tidsserie](../1.4/4/) | Kolada N02797. Andel av invånare 16–24 år inom respektive geografi och kön. Norrbotten, länets kommuner och riket från 2008 som i målbildsskriptet. |

## Kontroller mot PBIX

PBIX-filen innehåller fem rapportsidor och inbyggda Power BI-linjediagram. Den innehåller inga Deneb-specifikationer, och de två DAX-måtten ritar linjesymboler för legenden. Diagrammen för medellivslängd, föräldrapenning, VAB och UVAS använder en observation per serie och period. Visualiseringens värdetabell behåller samma serieordning när året ändras och kan användas för att framhäva en serie.

| Dataset | Numeriska värden som matchar PBIX på gemensamma perioder | Senaste period i första webbexporten |
| --- | ---: | --- |
| Medellivslängd | 736 | 2021–2025 |
| Föräldrapenning | 405 | 2025 |
| VAB | 399 | 2025 |
| Ohälsotalet | 2 835 | 2023 |
| UVAS | 767 | 2024 |

För Ohälsotalet matchar varje källrad. I PBIX-diagrammet summeras de tre könsraderna till ett värde per år. Med Norrbotten 2023 som kontroll summerar det till 77,4. Motsvarande webbdiagram visar tre publicerade serier. Totalen är 25,6, kvinnor 31,4 och män 20,4 nettodagar per person i åldern 20–64.

För UVAS är den enda skillnaden på gemensamma perioder att Arjeplog, kvinnor 2023, visas som saknat enligt kommentaren i Blad1. Kolada skickar 0 i den cellen och i samma serie för 2024. Båda visas som luckor och tomma CSV-celler. Publicerade andelar från Kolada används direkt i övrigt. Inga totaler beräknas från könsandelar.

## Uppdatering och inbäddning

SCB-flödet använder `pxweb2r` med tabellmetadata. Oförändrade tabeller hoppas över efter första godkända exporten. Föräldrapenning, VAB och UVAS hämtas med avgränsade KPI-uttag via Kolada-flödet. Koladas KPI-metadata beskriver nästa planerade publicering, så historiken hämtas per KPI och källdatumet lämnas tomt.

Kör enbart målbildens källor lokalt med `Rscript r/uppdatera_webbdata.R 1.4/1 1.4/2 1.4/2/vab 1.4/3 1.4/4`. Webbläsarkontrollen körs med `python tests/malbild-1-4-webb.py` efter installation av Playwright och Chromium. Använd webbvägarna som iframe-källor enligt repots [instruktion för Umbraco](../README.md#förhandsgranska-och-bädda-in).
