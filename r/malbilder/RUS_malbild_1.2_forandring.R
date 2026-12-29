# ---- Hämta nettoförändring vid ombyggnad eller antal rivna lägenheter ----

tabell <- installningar$tableId
falt <- installningar$dimensions[[1]]$field
urval <- list(Region = unlist(installningar$regionCodes), ContentsCode = "*", Tid = "*")
urval[[falt]] <- "*"
etiketter <- unlist(pxweb2_meta(tabell)$dimension[[falt]]$category$label)
delar <- pxweb2_hamta_data(tabell, urval) |>
  transmute(Ar = as.integer(Tid), Regionkod = Region,
            Kategori = unname(etiketter[.data[[falt]]]), Varde = value)
if (tabell == "TAB2539") stopifnot(all(is.na(delar$Varde) | delar$Varde >= 0))

# ---- Summera utan att ersätta saknade uppgifter med noll ----

total <- delar |>
  summarise(Varde = sum(Varde), .by = c(Ar, Regionkod)) |>
  mutate(Kategori = "Totalt")
resultat_bostad <- bind_rows(delar, total) |>
  rename(!!falt := Kategori) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod") |>
  lagg_till_pxweb2_metadata(tabell) |>
  lagg_till_styrande_metadata(tabell)
setNames(list(resultat_bostad), installningar$dataset)
