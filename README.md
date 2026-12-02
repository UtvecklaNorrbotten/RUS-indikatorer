# RUS-indikatorer

Webbvisualiseringar för uppföljningen av Norrbottens regionala utvecklingsstrategi.

## Publicerade indikatorsidor

- [1.2/1 Färdigställda bostäder i nybyggda hus](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.2/1/)
- [1.2/2 Bostadsbestånd](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.2/2/)
- [1.2/3 Bostadsmarknadsläget](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.2/3/)
- [1.2/5 Digitalt tillgängliggjorda detaljplaner](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.2/5/)
- [4.3/2 Växthusgasutsläpp från transporter](https://utvecklanorrbotten.github.io/RUS-indikatorer/4.3/2/)
- [4.3/3 Skadade i fall-, påkörnings- och cykel-mopedolyckor](https://utvecklanorrbotten.github.io/RUS-indikatorer/4.3/3/)

## Publicerade datafiler för målbild 1.2

- [1.2/1 Färdigställda bostäder i nybyggda hus (JSON)](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.2/1/data.json)
- [1.2/2 Bostadsbestånd (JSON)](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.2/2/data.json)
- [1.2/3 Bostadsmarknadsläget (JSON)](https://utvecklanorrbotten.github.io/RUS-indikatorer/1.2/3/data.json)

## Prototyper för inbäddning

- [Grundprototyp för inbäddning](https://utvecklanorrbotten.github.io/RUS-indikatorer/)
- [Avancerat inbäddningstest](https://utvecklanorrbotten.github.io/RUS-indikatorer/test/)

## Uppdatera statistik

[Uppdatera RUS webbdata](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/actions/workflows/uppdatera-webbdata.yml) körs varje måndag kl. 06.37 UTC. Det går också att välja **Run workflow** i GitHub Actions.

[r/uppdatera_webbdata.R](r/uppdatera_webbdata.R) hämtar och validerar källorna nedan. Det använder `pxweb2r` med SCB:s PxWeb 2.0 för regionkoder och regionnamn. Arbetsflödet committar bara ändrade datafiler, begär vid behov ett bygge av GitHub Pages och jämför de publicerade filerna med de uppdaterade filerna i repot. Om en indikator misslyckas behålls dess senaste datafil, de övriga kan uppdateras och körningen flaggar felet.

| Indikator | Källa | Datafil |
| --- | --- | --- |
| 1.2/1 Färdigställda bostäder i nybyggda hus | SCB, TAB4193 | [JSON](1.2/1/data.json) |
| 1.2/2 Bostadsbestånd | SCB, TAB824 | [JSON](1.2/2/data.json) |
| 1.2/3 Bostadsmarknadsläget | Boverkets bostadsmarknadsenkät via Kolada, U30446, U30456, U30458, U30460 och U30461 | [JSON](1.2/3/data.json) |
| 1.2/5 Digitalt tillgängliggjorda detaljplaner | Lantmäteriets Nationella geodataplattform, Geodatakatalog Sökning v1 – Detaljplan v2 | `1.2/5/data.json` skapas vid första godkända hämtningen |
| 4.3/2 Växthusgasutsläpp från transporter | Nationella emissionsdatabasen, SMHI | [JSON](4.3/2/data.json) |
| 4.3/3 Skadade i fall-, påkörnings- och cykel-mopedolyckor | Transportstyrelsen, Strada | [JSON](4.3/3/data.json) |

Bostadsmarknadsläget avser kommunernas bedömningar. Koderna är 0 för underskott, 1 för balans och 2 för överskott. Saknade svar lagras som `null`. Källdatum lämnas tomt eftersom Koladas aktuella KPI-metadata avser nästa planerade publicering.

Det lokala R-flödet kan användas separat för Power BI eller för analys av känsliga uppgifter. Webbflödet hämtar sina underlag direkt från de angivna källorna. Enskilda indikatorer kan hämtas med exempelvis `Rscript r/uppdatera_webbdata.R 1.2/1 1.2/3`.

### Aktivera hämtning av detaljplaner

1. Använd Region Norrbottens NGP-konsumentkonto och skapa eller använd en OAuth 2.0-applikation i [Lantmäteriets API-portal för produktion](https://apimanager.lantmateriet.se/). Applikationen ska ha åtkomst till **Geodatakatalog Sökning** och stödja **Client Credentials**. Se [Lantmäteriets guide för organisationskonsumenter](https://www.lantmateriet.se/sv/nationella-geodataplattformen/konsument/bli-konsument-som-organisation/).
2. Öppna [Actions secrets and variables](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/settings/secrets/actions) i repot. Klicka på **New repository secret** och lägg till Client ID som `NGP_CLIENT_ID` och Client Secret som `NGP_CLIENT_SECRET`.
3. Kör [Uppdatera RUS webbdata](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/actions/workflows/uppdatera-webbdata.yml) med **Run workflow** på `main`.

Hämtningen räknar unika planobjekt som går att hitta i NGP per kommun, oavsett planstatus. Planbestämmelser räknas inte. En nolla betyder att inga planobjekt hittades i NGP för kommunen. Varje år visar den senaste ögonblicksbilden som hämtades under året och tidigare mätår behålls. Första godkända körningen startar tidsserien.

## Förhandsgranska och bädda in

Kör `python -m http.server 8000` i repo-roten och öppna en indikators sökväg, till exempel `/1.2/1/`, på den lokala servern.

Använd respektive sidas webbadress som iframe-källa i Umbraco och sätt en beskrivande titel på ramen. Sidan anpassar sig till bredden och kan rullas i en kort ram. När modulen stödjer flexibel höjd kan den använda meddelandet `{ type: "rus:height", height }`. Hanteraren ska verifiera både publiceringens origin och att `event.source` är den aktuella ramens `contentWindow` innan höjden sätts.

[Granskning av målbild 4.3 och struktur för fler indikatorer](docs/malbild-4.3.md)
