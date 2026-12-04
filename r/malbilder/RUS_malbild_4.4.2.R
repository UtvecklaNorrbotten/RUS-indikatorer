# ---- Hämta producerad el i MWh för varje produktionssätt ----

tabell <- installningar$tableId
produktionssatt <- unlist(pxweb2_meta(tabell)$dimension$Produktionssatt$category$label)
elproduktion <- pxweb2_hamta_data(tabell, list(
  Region = unlist(installningar$regionCodes), Produktionssatt = "*", Bransle = "17",
  ContentsCode = installningar$measureCode, Tid = "*"
)) |>
  transmute(Ar = as.integer(Tid), Regionkod = Region,
            Produktionssatt = stringr::str_to_sentence(unname(produktionssatt[Produktionssatt]), locale = "sv"),
            Varde = value) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod")
stopifnot(all(is.na(elproduktion$Varde) | elproduktion$Varde >= 0))

# SCB:s total och saknade uppgifter behålls även när enskilda kraftslag är sekretessmarkerade.
elproduktion <- elproduktion |>
  lagg_till_pxweb2_metadata(tabell) |>
  lagg_till_styrande_metadata(tabell)

list(Elproduktion = elproduktion)
