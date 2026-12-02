# ---- Hämta median nettoinkomst ----

tabell <- installningar$tableId
meta <- pxweb2_meta(tabell)
alder <- unlist(meta$dimension$Alder$category$label)
fodelseregion <- unlist(meta$dimension$Fodelseregion$category$label)
fodelseregion[c("SAMT", "FSv", "UtrF")] <- c("Totalt", "Födda i Sverige", "Utrikes födda")
vistelsetid <- unlist(meta$dimension$VistelsetidUF$category$label)
vistelsetid[c("SAMT", "20-")] <- c("Totalt", "20 år eller längre i Sverige")
kon <- c("2" = "Kvinnor", "1" = "Män", "1+2" = "Totalt")

query <- list(
  Region = unlist(installningar$regionCodes), Kon = names(kon),
  Fodelseregion = "*", VistelsetidUF = "SAMT", Alder = "*",
  ContentsCode = installningar$measureCode, Tid = "*"
)
inkomst_samtliga_tider <- pxweb2_hamta_data(tabell, query)

# Vistelsetid redovisas för utrikes födda. Utgå från SCB:s publicerade grupper.
query$Fodelseregion <- setdiff(names(fodelseregion), c("SAMT", "FSv"))
query$VistelsetidUF <- setdiff(names(vistelsetid), "SAMT")
inkomst_vistelsetider <- pxweb2_hamta_data(tabell, query)

inkomst <- bind_rows(inkomst_samtliga_tider, inkomst_vistelsetider) |>
  filter(any(is.finite(value)), .by = c(Region, Kon, Fodelseregion, VistelsetidUF, Alder)) |>
  transmute(
    Ar = as.integer(Tid), Regionkod = Region,
    Aldersgrupp = unname(alder[Alder]), Fodelseregion = unname(fodelseregion[Fodelseregion]),
    Vistelsetid = unname(vistelsetid[VistelsetidUF]), Kon = unname(kon[Kon]),
    Varde = value
  ) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod") |>
  lagg_till_pxweb2_metadata(tabell) |>
  lagg_till_styrande_metadata(tabell)

list(Median_nettoinkomst = inkomst)
