# RUS-indikatorer

Webbvisualiseringar för uppföljningen av Norrbottens regionala utvecklingsstrategi.

- [4.3/2 Växthusgasutsläpp från transporter](https://utvecklanorrbotten.github.io/RUS-indikatorer/4.3/2/)
- [4.3/3 Skadade i fall-, påkörnings- och cykel-mopedolyckor](https://utvecklanorrbotten.github.io/RUS-indikatorer/4.3/3/)

## Uppdatera statistik

[Uppdatera RUS webbdata](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/actions/workflows/uppdatera-webbdata.yml) körs varje måndag kl. 06.37 UTC. Det går också att välja **Run workflow** i GitHub Actions.

[r/uppdatera_webbdata.R](r/uppdatera_webbdata.R) hämtar de öppna Excel-filerna från SMHI och Transportstyrelsen. Det använder `pxweb2r` med SCB:s PxWeb 2.0 för regionkoder och regionnamn. De validerade serierna sparas som kompakt JSON i `4.3/2/data.json` och `4.3/3/data.json`, med gemensamma årtal och kategorilistor. Arbetsflödet committar bara ändrade datafiler, begär vid behov ett bygge av GitHub Pages och jämför de publicerade filerna med de uppdaterade filerna i repot.

Det lokala R-flödet kan användas separat för Power BI eller för analys av känsliga uppgifter. Webbflödet hämtar sina underlag direkt från de öppna källorna.

## Förhandsgranska och bädda in

Kör `python -m http.server 8000` i repo-roten och öppna `/4.3/2/` eller `/4.3/3/` på den lokala servern.

Använd respektive sidas webbadress som iframe-källa i Umbraco och sätt en beskrivande titel på ramen. Sidan anpassar sig till bredden och kan rullas i en kort ram. När modulen stödjer flexibel höjd kan den använda meddelandet `{ type: "rus:height", height }`. Hanteraren ska verifiera både publiceringens origin och att `event.source` är den aktuella ramens `contentWindow` innan höjden sätts.

[Granskning av målbild 4.3 och struktur för fler indikatorer](docs/malbild-4.3.md)
