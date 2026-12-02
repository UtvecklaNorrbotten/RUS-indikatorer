# ---- Beräkna folkmängd och andel inom varje åldersgrupp ----

# Den delade folkmängdshämtningen anropar pxweb2_hamta_data() och returnerar Ar som heltal.
folkmangd <- hamta_folkmangd(unlist(installningar$regionCodes))
totaler <- folkmangd$data |>
  filter(Aldersgrupp == "Totalt") |>
  select(Ar, Regionkod, Kon, Totalt = Antal)
alder <- folkmangd$data |>
  filter(Aldersgrupp != "Totalt") |>
  left_join(totaler, by = c("Ar", "Regionkod", "Kon"), relationship = "many-to-one") |>
  mutate(Andel = if_else(Totalt > 0, 100 * Antal / Totalt, NA_real_)) |>
  pivot_longer(c(Antal, Andel), names_to = "Matt", values_to = "Varde") |>
  select(-Totalt)

# ---- Lägg till källmetadata ----

alder <- alder |>
  lagg_till_pxweb2_metadata(folkmangd$tabeller) |>
  lagg_till_styrande_metadata(folkmangd$styrande)

list(
  Folkmangd_alder_kon = alder
)
