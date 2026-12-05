# ---- Hämta deltagare efter folkbokföringsregion ----

tabell <- installningar$tableId
meta <- pxweb2_meta(tabell)
kon <- c("2" = "Kvinnor", "1" = "Män", "1+2" = "Totalt")
alder <- c("SAMAB" = "Samtliga åldrar", "00-12" = "0–12 år", "13-19" = "13–19 år",
           "20-24G" = "20–24 år", "25-44" = "25–44 år", "45-64" = "45–64 år", "65+" = "65+ år")
niva <- trimws(unlist(meta$dimension$UtbildningsNiva$category$label))
niva["9"] <- "Alla utbildningsnivåer"
form <- unlist(meta$dimension$Verksamhetsform$category$label)
# Hämta totalen direkt: en deltagare kan tillhöra flera studieförbund eller verksamheter.
query <- list(Verksamhetsform = "*", FolkbokfReg = unlist(installningar$regionCodes),
              Studieforbund = "TOTFORB", Kon = names(kon), UtbildningsNiva = "*",
              Aldersgrupp = names(alder), ContentsCode = "000006YC", Tid = "*")
folkbildning <- pxweb2_hamta_data(tabell, query) |>
  transmute(Ar = as.integer(Tid), Regionkod = FolkbokfReg,
            Verksamhetsform = unname(form[Verksamhetsform]), Kon = unname(kon[Kon]),
            Aldersgrupp = unname(alder[Aldersgrupp]), Utbildningsniva = unname(niva[UtbildningsNiva]),
            Varde = value) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod")
stopifnot(all(is.na(folkbildning$Varde) | folkbildning$Varde >= 0))
folkbildning <- folkbildning |>
  mutate(Variabel = installningar$title, Variabel_kort = installningar$title) |>
  lagg_till_pxweb2_metadata(tabell) |>
  lagg_till_styrande_metadata(tabell)
list(
  Deltagare_folkbildning = folkbildning
)
