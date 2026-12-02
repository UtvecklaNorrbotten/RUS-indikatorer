# RUS-indikatorer

Webbvisualiseringar för uppföljningen av Norrbottens regionala utvecklingsstrategi.

- [4.3/2 Växthusgasutsläpp från transporter](https://utvecklanorrbotten.github.io/RUS-indikatorer/4.3/2/)
- [4.3/3 Skadade i fall-, påkörnings- och cykel-mopedolyckor](https://utvecklanorrbotten.github.io/RUS-indikatorer/4.3/3/)

## Uppdatera statistik

Målbildsskripten i [r/malbilder](r/malbilder/) körs av RUS-projektets befintliga `main.R`. För 4.3 ersätter de tre skripten den tidigare samlade `RUS_malbild_4.3.R` i RUS-projektets målbildsmapp. `main.R` skriver samma Parquet-filer och tillhörande metadata som tidigare, med tillagda riksvärden för utsläpp och olyckor.

Kör från webb-repots rot efter att `main.R` har uppdaterat godkända dataset. Kommandot använder R-paketen `arrow` och `jsonlite`.

```sh
Rscript r/exportera_webbdata.R "~/RUS/hamta_indikatorer/utdata"
```

Exporten använder den uttryckliga listan över dataset, geografier och dimensioner i [indikatorer.json](assets/indikatorer.json). Den validerar alla dataset före filbyte. Granska ändringarna i `4.3/2/data.json` och `4.3/3/data.json` före commit. GitHub Pages publicerar från `main`.

## Förhandsgranska och bädda in

Kör `python -m http.server 8000` i repo-roten och öppna `/4.3/2/` eller `/4.3/3/` på den lokala servern.

Använd respektive sidas webbadress som iframe-källa i Umbraco och sätt en beskrivande titel på ramen. Sidan anpassar sig till bredden och kan rullas i en kort ram. När modulen stödjer flexibel höjd kan den använda meddelandet `{ type: "rus:height", height }`. Hanteraren ska verifiera både publiceringens origin och att `event.source` är den aktuella ramens `contentWindow` innan höjden sätts.

[Granskning av målbild 4.3 och struktur för fler indikatorer](docs/malbild-4.3.md)
