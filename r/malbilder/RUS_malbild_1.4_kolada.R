# ---- Föräldrapenning, VAB och UVAS från Kolada ----

# Samma v3-uttag, fyrställiga geografikoder och könskoder som hamta_kolada.R.
kpi <- installningar$tableId
kon <- if (kpi == "N02797") c(T = "Totalt", K = "Kvinnor", M = "Män") else c(T = "Totalt")
geografier <- filter(region_tabell, Regionkod %in% unlist(installningar$regionCodes))
statistik <- kolada_hamta_data(kpi, geografier, kon)

if (kpi == "N02797") {
  # Blad1 flaggar Arjeplog. Kolada skickar ett numeriskt nollvärde för de
  # prickade uppgifterna; behåll luckan också i exporten.
  statistik <- statistik |>
    filter(Ar >= 2008L) |>
    mutate(Varde = replace(Varde, Regionkod == "2506" & Kon == "Kvinnor" &
                             !is.na(Varde) & Varde == 0, NA_real_))
}

stopifnot(
  all(is.na(statistik$Varde) | between(statistik$Varde, 0, 100)),
  setequal(statistik$Kon, unname(kon)),
  all(geografier$Regionkod %in% statistik$Regionkod[is.finite(statistik$Varde)])
)

# KPI-metadata beskriver nästa planerade publicering, även när historik revideras.
attr(statistik, "dataset_metadata") <- tibble(
  Kalla_id = kpi, Kalla_uppdaterad_datum = as.Date(NA_character_)
)
attr(statistik, "styrande_kalla") <- kpi
attr(statistik, "tillganglighetsdatum") <- as.Date(NA_character_)

setNames(list(statistik), installningar$dataset)
