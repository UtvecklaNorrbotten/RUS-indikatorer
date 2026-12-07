# ---- Långtidsarbetslöshet och gymnasieexamen från Kolada ----

kpi <- installningar$tableId
kon <- c(T = "Totalt", K = "Kvinnor", M = "Män")
geografier <- filter(region_tabell, Regionkod %in% unlist(installningar$regionCodes))
statistik <- kolada_hamta_data(kpi, geografier, kon)

stopifnot(
  all(is.na(statistik$Varde) | between(statistik$Varde, 0, 100)),
  setequal(statistik$Kon, unname(kon)),
  all(geografier$Regionkod %in% statistik$Regionkod[is.finite(statistik$Varde)])
)

# Behåll även år då källan bara har värden för vissa geografier eller kön.
statistik <- statistik |>
  complete(Ar, nesting(Regionkod, Region, Regionkod_kolada), Kon)

# Publiceringsdatumen i KPI-metadata gäller nästa planerade publicering.
attr(statistik, "dataset_metadata") <- tibble(
  Kalla_id = kpi, Kalla_uppdaterad_datum = as.Date(NA_character_)
)
attr(statistik, "styrande_kalla") <- kpi
attr(statistik, "tillganglighetsdatum") <- as.Date(NA_character_)

setNames(list(statistik), installningar$dataset)
