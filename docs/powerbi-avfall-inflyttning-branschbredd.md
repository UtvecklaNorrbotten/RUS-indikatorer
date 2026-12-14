# Power BI-migrering för 1.2/6, 2.4/1 och 3.2/1

| Nr | Målbild | Underlag | Power BI-original |
| --- | --- | --- | --- |
| 1.2/6 | Samhällsplanering för trygga och attraktiva livsmiljöer | Blad1, rad 15 | [Avfall till deponi](https://app.powerbi.com/view?r=eyJrIjoiMWIxYTc3MjItYmVmYS00YmRhLTg2MDgtNTZmMjZkMWUxZDllIiwidCI6ImE2NzUyMGYyLTNlNTItNGU4Yy05MzJjLTczNTYwZTg5NTYxMCIsImMiOjh9&pageName=afb2ecae64befc72f989) |
| 2.4/1 | Behålla, attrahera och etablera arbetskraft | Blad1, rad 48 | [Inflyttning](https://app.powerbi.com/view?r=eyJrIjoiMmU3MWZlMGYtNDQwZi00NzZlLWJkZTgtNGEyNTVkZjA5NGZiIiwidCI6ImE2NzUyMGYyLTNlNTItNGU4Yy05MzJjLTczNTYwZTg5NTYxMCIsImMiOjh9&pageName=a24e9246e52675c76c75) |
| 3.2/1 | Ett breddat näringsliv som stärker samhället | Blad1, rad 57 | [Branschbredd](https://app.powerbi.com/view?r=eyJrIjoiMTlhNTAxOTYtMjkxMS00Zjk3LWExMGEtZDcxMzQ5MGExNDVmIiwidCI6ImE2NzUyMGYyLTNlNTItNGU4Yy05MzJjLTczNTYwZTg5NTYxMCIsImMiOjh9&pageName=d485dd59c7b58d19e8a5) · [Utveckling över tid](https://app.powerbi.com/view?r=eyJrIjoiMTlhNTAxOTYtMjkxMS00Zjk3LWExMGEtZDcxMzQ5MGExNDVmIiwidCI6ImE2NzUyMGYyLTNlNTItNGU4Yy05MzJjLTczNTYwZTg5NTYxMCIsImMiOjh9&pageName=4dbd92b7fa08354695e6) |

## 1.2/6 Kommunalt avfall till deponi

Koladas U07519 använder Avfall Sveriges uppgifter. Täljaren är grovavfall till deponi, inklusive vissa övriga avfallsslag som ingår i det kommunala avfallsansvaret. Nämnaren är invånarantalet justerat för fritidshus, gästnätter och in- och utpendling. Det publicerade nyckeltalet används direkt i kg per justerad invånare för Norrbottens 14 kommuner.

Originalet visar grupperade staplar för de tre senaste åren och sorterar kommunerna efter summan av deras redovisade årsvärden. Webbversionen visar upp till fem senaste år med minst ett redovisat kommunvärde. Åren skiljs åt med kontrasterande färger och fyllnadsmönster i diagram, legend och SVG-export. Kommunerna sorteras efter summan av värdena för åren som visas. Första webbexporten omfattar 2018–2025. De 67 publicerade värdena till och med 2024 överensstämmer med PBIX-modellen. R-skriptets 31 tomma kompletteringsrader sparas som `null`. Exempelvis är Luleås värde 3,57 kg för 2024 och 3,67 kg för 2025.

## 2.4/1 Inflyttning

Källa 1 är tom i Excel. SCB är dokumenterad källa i både målbildsskriptet och `Dataset_metadata(2).parquet`. För 2002–2024 används TAB4693 med koderna `000001E7`, `000001E8` och `000001EB`. Köns- och födelseregionsdelarna summeras enligt originalskriptet. TAB6657 använder från 2025 koderna `0000087I`, `0000087J` och `0000087K` med SCB:s publicerade värden för samtliga födelseregioner och respektive könsgrupp. Totaler från 2025 tas direkt från källan eftersom SCB använder CKM.

Kommunredovisningen avser inflyttning från andra kommuner inom länet, från andra län och från utlandet. På länsnivå är de två sistnämnda typerna tillämpliga och på riksnivå enbart utrikes inflyttningar. SCB:s strukturella nollor behålls. Antalet divideras med folkmängden inom samma kön och geografi den 31 december och multipliceras med 1 000. Befolkningsunderlaget kommer från TAB638 och TAB5557, med samma totalurval och summeringar som i den uppladdade hjälptabellen.

Webbvyn har två staplade ytdiagram, män och kvinnor, med Norrbottens län som standard. Geografivalet omfattar kommunerna, länet och riket. Legendens val gäller båda diagrammen. Antal och antal per 1 000 visas vid datapunkter och ingår i CSV. Webbexporten innehåller också totalsiffror. Alla 3 456 kombinationer i PBIX-filen stämde, inklusive antal och kvot. Exempelvis hade Norrbotten 3 018 inflyttningar av män från andra län 2025, vilket motsvarar 23,54 per 1 000 män.

SCB-arbetsflödet läser metadata för samtliga ingående tabeller. Katalogen kontrolleras för efterföljande årstabeller inom samma två tabellserier. Exporten uppdateras efter validering av geografi, år, källvärden och nämnare.

## 3.2/1 Branschbredd

Koladas N45702 är andelen av samtliga branscher i SNI 2007 på femsiffernivå som finns representerade i geografin. Det krävs ett arbetsställe med den aktuella SNI-koden och minst en person som är klassificerad som sysselsatt där med koden. Excelkommentaren om minst tio företag är ett förslag och ingår inte i det publicerade måttet. Norrbottens län använder det publicerade länsvärdet. Källa och beräkningsunderlag ändrades från RAMS till BAS 2022. Webbflödet bevarar eventuellt saknade eller sekretessmarkerade värden som luckor.

Båda ursprungliga Vega-Lite-specifikationerna finns i [3.2/1](../3.2/1/). De extraherades ur respektive Deneb-visuals `vega.jsonSpec` i PBIX-filens rapportdefinition. Webbversionen använder dem med anpassningar för behållarbredd, svenska talformat och webbsidans urval. Staplarna använder senaste år och axeln 0–100. Tidsserien öppnas med Norrbotten valt. Y-axeln anpassas till de synliga serierna. Vid hovring visas värdet för den närmaste datapunkten och tabellen visar samma år. Tabellen visar annars senaste året med värden eller det år som valts i tabellens årsfilter. I jämförelsen kan en geografi visas eller döljas med ett klick på dess namn. Ett dubbelklick visar bara den valda geografin. Dubbelklicka på samma geografi igen för att visa alla. Geografierna skiljs åt med färg och linjetyp. CSV och SVG följer det aktuella urvalet. Alla 150 värden för 2015–2024 stämde mot PBIX. För 2024 är Norrbottens värde 78,3 och Luleås 61,9 procent.

Power BI-modellen har ett DAX-mått för kortet *Senast uppdaterad*. Statistikvärdena läses in från R-utdata. Webbens källdatum visas när källans föregående publiceringstidpunkt kan verifieras. Koladas nuvarande KPI-metadata beskriver nästa planerade publicering, så datumfältet lämnas tomt för de två Koladaindikatorerna.

## Inbäddning och nedladdning

Använd [Avfall till deponi](../1.2/6/), [Inflyttning](../2.4/1/), [Branschbredd](../3.2/1/) eller [Branschbredds tidsserie](../3.2/1/?diagram=utveckling) som iframe-källa. Grupperade kommunstaplar går att rulla i sidled i smala ramar. Inflyttningens diagram och branschbreddens tidsserie anpassas till ramens bredd. Staplar kan avmarkeras genom att klicka på dem igen, och tidsseriens geografifilter kan visa alla geografier. Nedladdning finns i den gemensamma menyn **Ladda ned**.
