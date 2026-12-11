# Manuellt uppladdade källfiler

Här lagras lokala originalfiler från indikatorernas förstakällor i `Indikatorer RUS 2026-12-02.xlsx`, blad `Blad1`. Behåll originalformat och filnamn samt alla blad, kolumner, enheter, kategorier och markeringar för saknade värden. Du behöver inte bearbeta, konvertera eller slå ihop filerna före uppladdning.

**Repot är offentligt. Alla filer som laddas upp blir offentliga.**

## Uppladdningsmappar

Varje rad motsvarar en uppladdningsmapp. Länkarna pekar på `main` och kan användas för de nya mapparna så snart ändringen har sammanfogats till `main`; GitHub Pages behöver inte publiceras.

| Indikator | Källa | Exakt sökväg från repo-roten | Uppladdning på main |
| --- | --- | --- | --- |
| 1.1/2–4 | Kulturdatabasen | [`indata/kulturdatabasen/`](kulturdatabasen/) | [Upload files](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/upload/main/indata/kulturdatabasen) |
| 1.4/5 | Brå – Gör din egen sökning | [`indata/bra/1.4-5/`](bra/1.4-5/) | [Upload files](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/upload/main/indata/bra/1.4-5) |
| 4.1/2 | Länstrafikens databas | [`indata/lanstrafiken/4.1-2/`](lanstrafiken/4.1-2/) | [Upload files](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/upload/main/indata/lanstrafiken/4.1-2) |
| 1.3/1 | Pipos Serviceanalys | [`indata/pipos/1.3-1/`](pipos/1.3-1/) | [Upload files](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/upload/main/indata/pipos/1.3-1) |
| 1.3/2 | Pipos Serviceanalys | [`indata/pipos/1.3-2/`](pipos/1.3-2/) | [Upload files](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/upload/main/indata/pipos/1.3-2) |
| 1.3/3 | Pipos Serviceanalys | [`indata/pipos/1.3-3/`](pipos/1.3-3/) | [Upload files](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/upload/main/indata/pipos/1.3-3) |
| 1.3/4 | Pipos Serviceanalys | [`indata/pipos/1.3-4/`](pipos/1.3-4/) | [Upload files](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/upload/main/indata/pipos/1.3-4) |
| 4.4/1 | Energiluppen | [`indata/energiluppen/4.4-1/`](energiluppen/4.4-1/) | [Upload files](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/upload/main/indata/energiluppen/4.4-1) |
| 4.4/2 | Energiluppen | [`indata/energiluppen/4.4-2/`](energiluppen/4.4-2/) | [Upload files](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/upload/main/indata/energiluppen/4.4-2) |
| 4.4/4 | Energiluppen | [`indata/energiluppen/4.4-4/`](energiluppen/4.4-4/) | [Upload files](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/upload/main/indata/energiluppen/4.4-4) |

Kulturdatabasens tre indikatorer delar mapp. Ladda upp en gemensam arbetsbok en gång. Brås mapp rymmer både ett samlat uttag och flera separata exportfiler. Varje mapps README beskriver vilket underlag som hör dit.

## Via GitHubs webbgränssnitt

1. Öppna **Upload files** för rätt mapp i tabellen. Du kan också öppna mappen på `main` och välja **Add file → Upload files**. Du behöver vara inloggad med skrivrättighet i repot.
2. Dra in originalfilerna, eller välj **choose your files**. Välj själva filerna så att de hamnar direkt i rätt mapp.
3. Kontrollera målmapp och filnamn. Skriv ett kort commitmeddelande och välj **Commit changes** till `main`. Om du använder en ny gren behöver dess pull request sammanfogas innan filerna finns på `main`.

## Från en lokal klon

Kör från repo-roten. Börja med en ren arbetskopia och hämta aktuell `main` innan du kopierar in dina filer:

```bash
git switch main
git pull --ff-only origin main
```

Kopiera originalfilerna till respektive mapp i tabellen. Lägg sedan till dem och kontrollera urvalet före commit:

```bash
git add -- indata/kulturdatabasen/ indata/bra/1.4-5/ indata/lanstrafiken/4.1-2/ indata/pipos/1.3-1/ indata/pipos/1.3-2/ indata/pipos/1.3-3/ indata/pipos/1.3-4/ indata/energiluppen/4.4-1/ indata/energiluppen/4.4-2/ indata/energiluppen/4.4-4/
git diff --cached --stat
git commit -m "Lägg till lokala källfiler för RUS-indikatorer"
git push origin main
```

Du kan begränsa `git add` till de mappar där du lagt filer. Använder du en arbetsgren kör du i stället `git push -u origin HEAD` och skapar en pull request till `main`.

Om samma filnamn redan finns i målmappen ersätter den nya versionen den aktuella filen; föregående version finns kvar i Git-historiken. Uppladdningen lagrar endast källunderlaget. Den startar ingen inläsning eller visualisering för dessa filer.
