# ---- Inflyttning efter kön och typ ----

geografier <- unlist(installningar$regionCodes, use.names = FALSE)
kon <- c("1" = "Män", "2" = "Kvinnor", TotSa = "Totalt")
typer <- c("Inflyttningar från kommuner inom länet", "Inflyttningar från övriga län",
           "Utrikes inflyttningar")
historiska_ar <- as.character(2002:2024)

# Historiken har delvärden efter födelseregion och kön.
flytt_aldre <- pxweb2_hamta_data("TAB4693", list(
  Region = geografier, Alder = "tot", Kon = c("1", "2"),
  Fodelseregion = c("09", "11"),
  ContentsCode = c("000001E7", "000001E8", "000001EB"), Tid = historiska_ar
)) |>
  transmute(Ar = as.integer(Tid), Regionkod = Region, Kon = unname(kon[Kon]),
            Variabel = unname(setNames(typer, c("000001E7", "000001E8", "000001EB"))[ContentsCode]),
            Varde = value) |>
  summarise(Varde = sum(Varde), .by = c(Ar, Regionkod, Kon, Variabel))
flytt_aldre <- bind_rows(flytt_aldre, flytt_aldre |>
  summarise(Varde = sum(Varde), .by = c(Ar, Regionkod, Variabel)) |>
  mutate(Kon = "Totalt"))

# Från 2025 används publicerade totaler. CKM gör delvärden olämpliga för summering till total.
flytt_tabeller <- pxweb2_arstabeller("Flyttningar", "Flyttningar efter födelseregion, region, ålder och kön.", "TAB6657")
flytt_nyare <- bind_rows(lapply(flytt_tabeller$id, function(tabell) {
  meta <- pxweb2_meta(tabell)
  etiketter <- unlist(meta$dimension$ContentsCode$category$label)
  koder <- names(etiketter)[match(typer, etiketter)]
  ar <- names(meta$dimension$Tid$category$label)
  stopifnot(!anyNA(koder), all(grepl("^[0-9]{4}$", ar)), all(ar >= "2025"))
  pxweb2_hamta_data(tabell, list(
    Region = geografier, Alder = "TotSA", Kon = names(kon),
    Fodelseregion = "samt", ContentsCode = koder, Tid = ar
  )) |>
    transmute(Ar = as.integer(Tid), Regionkod = Region, Kon = unname(kon[Kon]),
              Variabel = unname(etiketter[ContentsCode]), Varde = value, Tabell = tabell)
})) |>
  distinct(Ar, Regionkod, Kon, Variabel, .keep_all = TRUE)
stopifnot(setequal(unique(flytt_nyare$Ar), seq.int(2025L, as.integer(max(flytt_tabeller$lastPeriod)))))


# ---- Folkmängd den 31 december efter samma geografi och kön ----

bef_aldre <- pxweb2_hamta_data("TAB638", list(
  Region = geografier, Civilstand = "*", Kon = c("1", "2"), Alder = "tot",
  ContentsCode = "BE0101N1", Tid = historiska_ar
)) |>
  transmute(Ar = as.integer(Tid), Regionkod = Region, Kon = unname(kon[Kon]), Folkmangd = value) |>
  summarise(Folkmangd = sum(Folkmangd), .by = c(Ar, Regionkod, Kon))
bef_aldre <- bind_rows(bef_aldre, bef_aldre |>
  summarise(Folkmangd = sum(Folkmangd), .by = c(Ar, Regionkod)) |>
  mutate(Kon = "Totalt"))

bef_tabeller <- pxweb2_arstabeller("civilstånd", "Folkmängden efter region, civilstånd, ålder och kön.", "TAB5557")
bef_nyare <- bind_rows(lapply(bef_tabeller$id[bef_tabeller$firstPeriod <= max(flytt_nyare$Ar)], function(tabell) {
  meta <- pxweb2_meta(tabell)
  etiketter <- unlist(meta$dimension$ContentsCode$category$label)
  kod <- names(etiketter)[match("Folkmängd", etiketter)]
  ar <- intersect(names(meta$dimension$Tid$category$label), as.character(unique(flytt_nyare$Ar)))
  stopifnot(!is.na(kod), length(ar) > 0L)
  pxweb2_hamta_data(tabell, list(
    Region = geografier, Civilstand = "SC", Kon = names(kon),
    Alder = "TotSA", ContentsCode = kod, Tid = ar
  )) |>
    transmute(Ar = as.integer(Tid), Regionkod = Region, Kon = unname(kon[Kon]),
              Folkmangd = value, Tabell = tabell)
})) |>
  distinct(Ar, Regionkod, Kon, .keep_all = TRUE)

statistik <- bind_rows(flytt_aldre, select(flytt_nyare, -Tabell)) |>
  left_join(bind_rows(bef_aldre, select(bef_nyare, -Tabell)),
            by = c("Ar", "Regionkod", "Kon"), relationship = "many-to-one") |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod") |>
  mutate(Varde_per_1000 = if_else(Folkmangd > 0, Varde / Folkmangd * 1000, NA_real_))

stopifnot(
  all(is.finite(statistik$Folkmangd) & statistik$Folkmangd > 0),
  all(is.na(statistik$Varde) | (statistik$Varde >= 0 & statistik$Varde == floor(statistik$Varde)))
)
senaste_ar <- max(statistik$Ar[is.finite(statistik$Varde_per_1000)])
stopifnot(senaste_ar == max(flytt_nyare$Ar))
styrande <- unique(c(flytt_nyare$Tabell[flytt_nyare$Ar == senaste_ar],
                     bef_nyare$Tabell[bef_nyare$Ar == senaste_ar]))
statistik <- statistik |>
  lagg_till_pxweb2_metadata(c("TAB4693", "TAB638", unique(c(flytt_nyare$Tabell, bef_nyare$Tabell)))) |>
  lagg_till_styrande_metadata(styrande)

setNames(list(statistik), installningar$dataset)
