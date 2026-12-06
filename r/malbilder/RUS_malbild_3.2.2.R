# ---- Chefer efter kön och bransch, BAS TAB4436 ----
meta <- pxweb2_meta("TAB4436")
branscher <- unlist(meta$dimension$SNI2007$category$label)
chefer <- hamta_bas_yrken(unlist(installningar$regionCodes)) |>
  filter(substr(Yrke2012, 1, 1) == "1") |>
  group_by(Tid, Region, SNI2007, Kon) |>
  summarise(Antal = sum(value), .groups = "drop") |>
  group_by(Tid, Region, SNI2007) |>
  mutate(Namnare = if (n() == 2L && setequal(Kon, c("1", "2"))) sum(Antal) else NA_real_,
         Varde = if_else(!is.na(Namnare) & Namnare > 0, 100 * Antal / Namnare, NA_real_)) |>
  ungroup() |>
  transmute(Ar = as.integer(Tid), Regionkod = Region,
            Bransch = trimws(unname(branscher[SNI2007])),
            Kon = if_else(Kon == "1", "Män", "Kvinnor"), Varde) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod")
stopifnot(all(is.na(chefer$Varde) | between(chefer$Varde, 0, 100)))
chefer <- chefer |>
  lagg_till_pxweb2_metadata("TAB4436") |>
  lagg_till_styrande_metadata("TAB4436")
list(Chefer_kon_bransch = chefer)
