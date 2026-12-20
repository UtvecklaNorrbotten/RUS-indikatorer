# ---- Hämta SCB:s publicerade övergångsandelar ----

tabell <- installningar$tableId
meta <- pxweb2_meta(tabell)
kon <- c("2" = "Kvinnor", "1" = "Män", "TOT2" = "Totalt")
program <- unlist(meta$dimension$Program$category$label)
program[c("tot", "Htot", "Ytot")] <- c("Samtliga program", "Högskoleförberedande program", "Yrkesprogram")
behorighet <- c("Tot" = "Totalt", "Beh" = "Behörig till högskolan", "Ejbeh" = "Ej behörig till högskolan")
matt <- c("0000002A" = "Inom 1 år", "00000811" = "Inom 3 år",
          "00000812" = "Inom 5 år", "0000081T" = "Inom 10 år")
betyg <- unlist(meta$dimension$GenomsnittBetygGym$category$label)
betyg["tot"] <- "Alla betygspoäng"
regionkoder <- unlist(installningar$regionCodes)
# B = bostadens läge. Skolkommun (G) ska inte ingå i samma serie.
query <- list(Region = ifelse(regionkoder == "00", "00", paste0(regionkoder, "B")),
              Program = "*", Kon = names(kon), Behorighet = names(behorighet),
              GenomsnittBetygGym = "*", ContentsCode = names(matt), Tid = "*")
overgang <- pxweb2_hamta_data(tabell, query) |>
  transmute(Ar = as.integer(sub("^[0-9]{4}/", "", Tid)),
            Regionkod = sub("B$", "", Region), Kon = unname(kon[Kon]),
            Program = unname(program[Program]), Behorighet = unname(behorighet[Behorighet]),
            Uppfoljning = unname(matt[ContentsCode]),
            Betygspoang = unname(betyg[GenomsnittBetygGym]), Varde = value) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod")
stopifnot(all(is.na(overgang$Varde) | between(overgang$Varde, 0, 100)))
overgang <- overgang |>
  mutate(Variabel = installningar$title, Variabel_kort = installningar$title) |>
  lagg_till_pxweb2_metadata(tabell) |>
  lagg_till_styrande_metadata(tabell)
list(
  Overgang_eftergymnasial = overgang
)
