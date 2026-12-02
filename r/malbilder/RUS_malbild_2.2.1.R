# ---- Hämta sysselsatta efter bransch och utbildningsnivå ----

tabell <- installningar$tableId
meta <- pxweb2_meta(tabell)
bransch <- setdiff(names(meta$dimension$SNI2007$category$label), "A-U+US")
utbildning <- unlist(meta$dimension$UtbildningsNiva$category$label)
kon <- c("2" = "Kvinnor", "1" = "Män")

sysselsatta <- pxweb2_hamta_data(tabell, list(
  Region = unlist(installningar$regionCodes), Kon = names(kon),
  SNI2007 = bransch, UtbildningsNiva = "*",
  ContentsCode = installningar$measureCode, Tid = "*"
)) |>
  transmute(
    Ar = as.integer(Tid), Regionkod = Region,
    Bransch = SNI2007, Utbildningsniva = unname(utbildning[UtbildningsNiva]),
    Kon = unname(kon[Kon]), Varde = value
  ) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod") |>
  lagg_till_pxweb2_metadata(tabell) |>
  lagg_till_styrande_metadata(tabell)

stopifnot(all(is.na(sysselsatta$Varde) | sysselsatta$Varde >= 0))

list(Sysselsatta_bransch_utbildning = sysselsatta)
