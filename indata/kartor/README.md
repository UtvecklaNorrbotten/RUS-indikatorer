# Kartunderlag för RUS-indikatorerna

Här finns två fullständiga TopoJSON-filer för Sverige. Kommunfilen innehåller 290 kommuner med nyckeln `KnKod`. Länsfilen innehåller 21 län med nyckeln `LnKod` och sparas för framtida länskartor. Läs koderna som text så att inledande nollor finns kvar.

## Uppdatera kommunkartan

Kör `python scripts/bygg_kommunkarta.py` från repots rot med pyproj och Shapely 2.1 eller senare (GEOS 3.12 eller senare). Skriptet avkodar koordinaterna som longitud och latitud trots filnamnet, projicerar till SWEREF 99 TM och skriver de 14 kommunerna i Norrbotten till `assets/norrbotten-kommuner.json`. Kartvyerna använder den filen direkt. Spara den tillsammans med eventuella ändringar av underlaget.

Originalens gränser är förenklade. Den vita ytan i västra Norrbotten finns i underlaget och markerar inte bortfall i statistiken.
