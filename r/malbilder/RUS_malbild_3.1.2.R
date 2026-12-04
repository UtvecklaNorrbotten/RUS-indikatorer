# ---- Hämta sysselsatta efter arbetsställets belägenhet och yrkesställning ----

tabell <- installningar$tableId
alder <- unlist(pxweb2_meta(tabell)$dimension$Alder$category$label)
kon <- c("1+2" = "Totalt", "1" = "Män", "2" = "Kvinnor")
fodelse <- c(tot = "Totalt", "in" = "Inrikes födda", ut = "Utrikes födda")
sysselsatta <- pxweb2_hamta_data(tabell, list(
  Region = unlist(installningar$regionCodes), Yrkesstallning = c("TOT", "EGAB", "EGFÖR"),
  Kon = names(kon), Alder = c("15-74", "15-24", "25-54", "55-74"),
  Fodelseregion = names(fodelse), ContentsCode = installningar$measureCode, Tid = "*"
)) |>
  transmute(Ar = as.integer(Tid), Regionkod = Region, Yrkesstallning,
            Kon = unname(kon[Kon]), Aldersgrupp = unname(alder[Alder]),
            Fodelseregion = unname(fodelse[Fodelseregion]), Antal = value) |>
  pivot_wider(names_from = Yrkesstallning, values_from = Antal)

# ---- Beräkna andelar inom samma geografi och befolkningsgrupp ----

foretagare <- sysselsatta |>
  rename(Sysselsatta = TOT, Egenföretagare = EGFÖR, `Företagare i aktiebolag` = EGAB) |>
  mutate(`Samtliga företagare` = Egenföretagare + `Företagare i aktiebolag`) |>
  pivot_longer(c(Egenföretagare, `Företagare i aktiebolag`, `Samtliga företagare`),
               names_to = "Foretagargrupp", values_to = "Antal") |>
  mutate(Foretagargrupp = enc2utf8(Foretagargrupp),
         Varde = if_else(Sysselsatta > 0, 100 * Antal / Sysselsatta, NA_real_)) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod")
stopifnot(all(is.na(foretagare$Varde) | between(foretagare$Varde, 0, 100)))

foretagare <- foretagare |>
  lagg_till_pxweb2_metadata(tabell) |>
  lagg_till_styrande_metadata(tabell)

list(Andel_foretagare = foretagare)
