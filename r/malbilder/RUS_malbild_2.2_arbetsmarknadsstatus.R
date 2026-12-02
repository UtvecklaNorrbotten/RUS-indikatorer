# ---- Hämta slutlig årsstatistik för arbetslöshet eller sysselsättningsgrad ----

tabell <- installningar$tableId
meta <- pxweb2_meta(tabell)
alder <- unlist(meta$dimension$Alder$category$label)
kon <- c("2" = "Kvinnor", "1" = "Män", "1+2" = "Totalt")
fodelseregion <- c("tot" = "Totalt", "in" = "Inrikes födda", "ut" = "Utrikes födda")

status <- pxweb2_hamta_data(tabell, list(
  Region = unlist(installningar$regionCodes), Kon = names(kon),
  Alder = "*", Fodelseregion = names(fodelseregion),
  ContentsCode = installningar$measureCode, Tid = "*"
)) |>
  transmute(
    Ar = as.integer(Tid), Regionkod = Region, Kon = unname(kon[Kon]),
    Aldersgrupp = unname(alder[Alder]), Fodelseregion = unname(fodelseregion[Fodelseregion]),
    Varde = value
  ) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod") |>
  lagg_till_pxweb2_metadata(tabell) |>
  lagg_till_styrande_metadata(tabell)

stopifnot(all(is.na(status$Varde) | between(status$Varde, 0, 100)))

setNames(list(status), installningar$dataset)
