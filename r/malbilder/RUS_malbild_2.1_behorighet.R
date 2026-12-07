# ---- Hämta behörighet efter grundskolan eller gymnasiet ----

regionkoder <- unlist(installningar$regionCodes)
gymnasiebehorighet <- identical(installningar$dataset, "Gymnasiebehorighet")
matt <- if (gymnasiebehorighet) {
  c(TAB1804 = "AA00037B", TAB1807 = "AA0003DZ", TAB1813 = "AA0003D2")
} else {
  c(TAB1804 = "AA00038B", TAB1807 = "AA0003D1", TAB1813 = "AA0003D3")
}
kallor <- list(
  TAB1804 = list(regioner = regionkoder[!regionkoder %in% c("00", "25")]),
  TAB1807 = list(regioner = "25"),
  TAB1813 = list(regioner = "00")
)
kon <- c("1" = "Män", "2" = "Kvinnor", "1+2" = "Totalt")

behorighet <- bind_rows(lapply(names(kallor), function(tabell) {
  kalla <- kallor[[tabell]]
  query <- list(Region = kalla$regioner, ContentsCode = matt[[tabell]], Tid = "*")
  if (tabell == "TAB1804") {
    query$Bakgrund <- names(kon)
  } else {
    query$Kon <- names(kon)
    query$Bakgrund <- "TOT"
  }
  data <- pxweb2_hamta_data(tabell, query)
  kon_kod <- if (tabell == "TAB1804") data$Bakgrund else data$Kon
  data |>
    transmute(Ar = as.integer(Tid), Regionkod = Region,
              Kon = unname(kon[kon_kod]), Varde = value, Tabell = tabell)
})) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod")

# ---- Kontrollera täckning och sätt källdatum ----

stopifnot(all(is.na(behorighet$Varde) | dplyr::between(behorighet$Varde, 0, 100)))
# Behåll perioder som ännu kan saknas i någon av tabellerna.
senaste_per_kalla <- tapply(behorighet$Ar, behorighet$Tabell, max)
styrande <- names(senaste_per_kalla)[senaste_per_kalla == min(senaste_per_kalla)]
behorighet <- behorighet |>
  select(-Tabell) |>
  complete(Ar, nesting(Regionkod, Region, Kon)) |>
  lagg_till_pxweb2_metadata(names(kallor)) |>
  lagg_till_styrande_metadata(styrande)

setNames(list(behorighet), installningar$dataset)
