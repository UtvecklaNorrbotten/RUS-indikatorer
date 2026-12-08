# ---- Avfall till deponi och branschbredd från Kolada ----

kpi <- installningar$tableId
geografier <- filter(region_tabell, Regionkod %in% unlist(installningar$regionCodes))
statistik <- kolada_hamta_data(kpi, geografier, c(T = "Totalt"))
ovre_grans <- if (kpi == "N45702") 100 else Inf

stopifnot(
  all(is.na(statistik$Varde) | (is.finite(statistik$Varde) &
    between(statistik$Varde, 0, ovre_grans))),
  !anyDuplicated(statistik[c("Ar", "Regionkod")]),
  all(geografier$Regionkod %in% statistik$Regionkod[is.finite(statistik$Varde)])
)

# Behåll även saknade kommunvärden i historiken.
statistik <- statistik |>
  filter(Ar >= installningar$firstYear) |>
  complete(Ar = seq.int(min(Ar), max(Ar)), nesting(Regionkod, Region, Regionkod_kolada),
           Kon = "Totalt")

# Koladas KPI-metadata beskriver nästa planerade publicering.
attr(statistik, "dataset_metadata") <- tibble(
  Kalla_id = kpi, Kalla_uppdaterad_datum = as.Date(NA_character_)
)
attr(statistik, "styrande_kalla") <- kpi
attr(statistik, "tillganglighetsdatum") <- as.Date(NA_character_)

setNames(list(statistik), installningar$dataset)
