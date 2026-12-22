# ---- Ohälsotalet efter geografi och kön, 16–64 år ----

kpi <- installningar$tableId
kon <- c(T = "Totalt", K = "Kvinnor", M = "Män")
geografier <- filter(region_tabell, Regionkod %in% unlist(installningar$regionCodes))
ohalsa <- kolada_hamta_data(kpi, geografier, kon)

# Behåll de publicerade könsraderna och totalraden var för sig.
stopifnot(
  all(is.na(ohalsa$Varde) | between(ohalsa$Varde, 0, 366)),
  nrow(distinct(filter(ohalsa, is.finite(Varde)), Regionkod, Kon)) ==
    nrow(geografier) * length(kon)
)

# Koladas KPI-metadata beskriver nästa planerade publicering, inte aktuella värden.
attr(ohalsa, "dataset_metadata") <- tibble(
  Kalla_id = kpi, Kalla_uppdaterad_datum = as.Date(NA_character_)
)
attr(ohalsa, "styrande_kalla") <- kpi
attr(ohalsa, "tillganglighetsdatum") <- as.Date(NA_character_)

setNames(list(ohalsa), installningar$dataset)
