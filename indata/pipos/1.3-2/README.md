# Pipos-underlag för 1.3/2 Närhet till dagligvarubutik

Lägg ditt aggregerade uttag från Pipos Serviceanalys i `indata/pipos/1.3-2/`. Spara gärna exporten i originalformat (Excel eller CSV) med uttagsdatum i filnamnet. Behåll tidigare daterade uttag så att det går att följa revideringar. Mappen ligger i ett offentligt repo, så välj ett underlag avsett för öppen publicering.

## Vilket uttag behövs?

Välj bemannade dagligvarubutiker med fullsortiment och avstånd längs väg. För varje mätår, kommun och tillgänglig könsgrupp behövs antalet invånare inom 10 km och det totala antalet invånare som andelen beräknas på. En export med samtliga avståndsklasser går också bra om 10 km är en klassgräns. Behåll Pipos beteckningar för saknade uppgifter och uppgifter om personer utan mätbart avstånd. Ta gärna med Norrbottens län, riket och båda könen tillsammans om dessa val finns.

Behåll källans kolumnnamn. Om definitionen, mätåret eller urvalet saknas i exporten kan du beskriva dem i en kort textfil bredvid den.

## Ladda upp i webbläsaren

1. [Öppna uppladdningen för den här mappen i GitHub](https://github.com/UtvecklaNorrbotten/RUS-indikatorer/upload/main/indata/pipos/1.3-2). Du kan också öppna mappen och välja **Add file → Upload files**.
2. Dra in exportfilen och välj **Commit changes**. Om GitHub föreslår en ny gren kan du öppna en pull request och sammanfoga den till `main`.

## Pusha från en lokal klon

Öppna repo-mappen i en terminal, byt till din arbetsgren och lägg exportfilen i `indata/pipos/1.3-2/`. Kör sedan följande kommandon.

```bash
git add -- indata/pipos/1.3-2/
git diff --cached --stat
git commit -m "Lägg till Pipos-uttag för närhet till dagligvarubutik"
git push -u origin HEAD
```

En uppladdning sparar underlaget. Indikatorsidan och inläsningen byggs när det första uttaget finns.
