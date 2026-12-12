# Cykelvägar, flyg och sjöfart

Utgår från main 4a5a066 och Excel Blad1 rader 29, 76, 78, 80, inklusive kommentarer. Öppna PR #3 och #15 kontrollerade. 4.1/2 berörs inte. Godsdelen har godkänts med årsarbetsbok om automatisk uppdatering fungerar.

| Indikator | Källa och mått | Geografi | Period |
| --- | --- | --- | --- |
| 4.1/3 | Miljöbarometern N.B3.J.2, m/invånare, publicerade värden | 14 kommuner + publicerat rike | 2021–2025 |
| 4.2/2 | EntryScape 4742f5c5-e877-4baa-b45c-4e3ab39a629e, passagerare i Linjefart och Charter | Arvidsjaur, Gällivare, Kiruna, Luleå, Pajala | 2005–2025 |
| 4.2/3 | Sjötrafik årsarbetsbok tabell 20, godshantering över kaj, lastat/lossat i 1 000 ton | Luleå, Piteå | 2024–2025 |
| Fartygsdel | Samma årsarbetsbok tabell 19, antal anlöp (ankommande fartyg) | Luleå, Piteå | 2024–2025 |
| 1.4/5 | Brå SOL, angivet kommunurval, båda publicerade måtten | Ej hämtat | Blockerad |

## Källkontroller

- Cykel: källans Excel-export ger Gällivare 2021 = 2,30118 m/invånare och riket 2025 = 2,672. Exporten har ingen rad för utebliven rapportering; tomma kommunår kompletteras till null. Noll omtolkas inte till saknat. Ett publicerat litet värde är inte bevis för fullständig rapportering. Riksvärdet används direkt och beräknas inte om.
- Gods: senaste filen hittas på https://www.trafa.se/sjofart/sjotrafik/ . Filen sjotrafik-2025.xlsx i publiceringsmappen 2026 innehåller Luleå 2025 lossat = 2263,844 och lastat = 5391,64959 (1 000 ton); Piteå lossat = 935,698956 och lastat = 934,741. Källans precision behålls i datapaket och CSV.
- Fartyg: samma fil tabell 19 ger Luleå 2025 = 508 och Piteå = 324 anlöp. Ingen summering av ankomst och avgång görs.
- Flyg: råa destinationsrader summeras separat per ankomst/avgång. Fältet passagerare används; kabinfaktorpassagerare och underindelningar adderas inte. Luleå 2025 ger 547721 ankommande + 557251 avresande = 1104972. Källans riktningar är Ankomst och Avgång; något separat totalfält finns inte i detta dataset. Militära rörelser ingår inte i det valda trafikurvalet. Bara avslutade år inkluderas och alla 12 rapportmånader måste finnas. Nio flygplats/riktning/år har luckor som behålls.

API T0802 har hamnar 14=Luleå och 21=Piteå samt godsvikt/godsrikt för 2021–2024. Årsarbetsboken används i godsvyn eftersom den ger 2025 och större precision. Ingen API-historik med annan precision har lagts ihop med den. Historiken byggs ut när nya årsarbetsböcker publiceras; tidigare sparade år behålls och de två åren i senaste filen ersätts av senaste publicerade värden. Revideringar längre bak än dessa två år fångas inte automatiskt av detta upplägg.

## Status

Samtliga fyra datavarianter har hämtats med verkliga data genom det gemensamma R-flödet och exporterats utan fel i GitHub Actions, körning 47650426708 (kod 008e086). Chromium-tester vid 1400 och 390 px godkända: kommunval från kartan, jämförelse av fem flygplatser/två hamnar, inga JavaScript-fel eller horisontell överströmning, och CSV-värden avstämda mot det nyexporterade datapaketet. Lokal R/Chromium saknades; verifieringen genomfördes därför i Actions.

Flygets Luleåtotal för 2025 har också kontrollerats mot Transportstyrelsens publicerade arbetsbok 260115-passagerarfrekvens-per-flygplats.xlsx: 1 104 972.

Brå SOL gav fortsatt HTTP 503. Brottsindikatorn är inte byggd; annan källa kräver separat beslut.
