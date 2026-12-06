# ---- Anställda i SSYK-huvudgrupp 2 respektive 3, BAS TAB4436 ----
yrkesomraden <- c(
  "2" = "Yrken med krav på fördjupad högskolekompetens",
  "3" = "Yrken med krav på högskolekompetens eller motsvarande"
)
yrken <- hamta_bas_yrken(unlist(installningar$regionCodes)) |>
  mutate(Huvudgrupp = substr(Yrke2012, 1, 1)) |>
  filter(Huvudgrupp %in% names(yrkesomraden)) |>
  group_by(Tid, Region, Huvudgrupp, Kon) |>
  # SNI-grupperna är ömsesidigt uteslutande, inklusive okänd verksamhet.
  # sum() utan na.rm bevarar en lucka om en enda deluppgift saknas.
  summarise(Varde = sum(value), .groups = "drop") |>
  transmute(Ar = as.integer(Tid), Regionkod = Region,
            Yrkesomrade = unname(yrkesomraden[Huvudgrupp]),
            Kon = if_else(Kon == "1", "Män", "Kvinnor"), Varde) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod")
yrken <- yrken |>
  lagg_till_pxweb2_metadata("TAB4436") |>
  lagg_till_styrande_metadata("TAB4436")
list(Yrken_hogskolekompetens = yrken)
