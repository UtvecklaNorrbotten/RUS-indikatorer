# ---- Hämta sysselsatta i näringslivet och offentlig förvaltning ----

tabell <- installningar$tableId
meta <- pxweb2_meta(tabell)
alder <- unlist(meta$dimension$Alder$category$label)
sektor <- c("030" = "Näringslivet", "550" = "Offentlig förvaltning")
kon <- c("2" = "Kvinnor", "1" = "Män")
fodelseregion <- c("tot" = "Totalt", "in" = "Inrikes födda", "ut" = "Utrikes födda")

sysselsatta <- pxweb2_hamta_data(tabell, list(
  Region = unlist(installningar$regionCodes), ArbetsSektor = names(sektor),
  Kon = names(kon), Alder = "*", Fodelseregion = names(fodelseregion),
  ContentsCode = installningar$measureCode, Tid = "*"
)) |>
  transmute(
    Ar = as.integer(Tid), Regionkod = Region,
    Sektor = unname(sektor[ArbetsSektor]), Aldersgrupp = unname(alder[Alder]),
    Fodelseregion = unname(fodelseregion[Fodelseregion]),
    Kon = unname(kon[Kon]), Varde = value
  ) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod") |>
  lagg_till_pxweb2_metadata(tabell) |>
  lagg_till_styrande_metadata(tabell)

stopifnot(all(is.na(sysselsatta$Varde) | sysselsatta$Varde >= 0))

list(Sysselsatta_sektor = sysselsatta)
