# ---- Hämta utbildningsnivå efter ålder och kön ----

tabell <- installningar$tableId
kon <- c("1" = "Män", "2" = "Kvinnor")
query <- list(Region = unlist(installningar$regionCodes),
              Alder = c(as.character(25:64), "tot16-74"),
              UtbildningsNiva = "*", Kon = names(kon),
              ContentsCode = "UF0506A1", Tid = "*")
underlag <- pxweb2_hamta_data(tabell, query)
niva <- c("1" = "Förgymnasial utbildning", "2" = "Förgymnasial utbildning",
          "3" = "Gymnasial utbildning", "4" = "Gymnasial utbildning",
          "5" = "Eftergymnasial utbildning", "6" = "Eftergymnasial utbildning",
          "7" = "Eftergymnasial utbildning", "US" = "Uppgift saknas")
aldersgrupper <- list("25–64 år" = as.character(25:64),
                     "25–50 år" = as.character(25:50), "16–74 år" = "tot16-74")

# ---- Summera disjunkta nivåer och beräkna andelar ----

utbildning <- bind_rows(lapply(names(aldersgrupper), function(grupp) {
  underlag |>
    filter(Alder %in% aldersgrupper[[grupp]]) |>
    transmute(Ar = as.integer(Tid), Regionkod = Region,
              Kon = unname(kon[Kon]), Utbildningsniva = unname(niva[UtbildningsNiva]),
              Varde = value) |>
    summarise(Varde = sum(Varde), .by = c(Ar, Regionkod, Kon, Utbildningsniva)) |>
    mutate(Aldersgrupp = grupp)
}))
utbildning <- bind_rows(utbildning, utbildning |>
  summarise(Varde = sum(Varde), .by = c(Ar, Regionkod, Utbildningsniva, Aldersgrupp)) |>
  mutate(Kon = "Totalt")) |>
  mutate(Varde = if (is.finite(sum(Varde)) && sum(Varde) > 0) 100 * Varde / sum(Varde) else NA_real_,
         .by = c(Ar, Regionkod, Kon, Aldersgrupp)) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod")
stopifnot(all(is.na(utbildning$Varde) | between(utbildning$Varde, 0, 100)))
utbildning <- utbildning |>
  mutate(Variabel = installningar$title, Variabel_kort = installningar$title) |>
  lagg_till_pxweb2_metadata(tabell) |>
  lagg_till_styrande_metadata(tabell)
list(
  Utbildningsniva = utbildning
)
