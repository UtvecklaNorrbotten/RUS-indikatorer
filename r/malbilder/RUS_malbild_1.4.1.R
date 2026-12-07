# ---- Återstående medellivslängd vid födseln ----

tabell <- installningar$tableId
kon <- c("1" = "Män", "2" = "Kvinnor")

medelliv <- pxweb2_hamta_data(tabell, list(
  Region = unlist(installningar$regionCodes), Kon = names(kon),
  ContentsCode = installningar$measureCode, Tid = "*"
)) |>
  transmute(
    Ar = as.integer(substr(Tid, 6L, 9L)), Regionkod = Region,
    Kon = unname(kon[Kon]), Varde = value, Arsintervall = Tid
  ) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod")

stopifnot(
  all(grepl("^[0-9]{4}-[0-9]{4}$", medelliv$Arsintervall)),
  all(medelliv$Ar - as.integer(substr(medelliv$Arsintervall, 1L, 4L)) == 4L),
  all(is.na(medelliv$Varde) | between(medelliv$Varde, 0, 120))
)

medelliv <- medelliv |>
  lagg_till_pxweb2_metadata(tabell) |>
  lagg_till_styrande_metadata(tabell)

list(Medellivslangd = medelliv)
