# ---- Kollektivtrafiknära läge och fossiloberoende personbilar ----

geo <- filter(region_tabell, Regionkod %in% unlist(installningar$regionCodes))
if (installningar$tableId == "U00501") {
  df <- kolada_hamta_data("U00501", geo, c(T = "Totalt"))
} else {
  omraden <- c(N07418 = "Samtliga områden", N07419 = "Inom tätort", N07412 = "Utanför tätort")
  df <- bind_rows(lapply(names(omraden), function(kpi) {
    kolada_hamta_data(kpi, geo, c(T = "Totalt", K = "Kvinnor", M = "Män")) |>
      mutate(Omradestyp = omraden[[kpi]])
  }))
  stopifnot(setequal(df$Omradestyp[is.finite(df$Varde)], unname(omraden)))
}
df <- filter(df, is.finite(Varde))
stopifnot(all(between(df$Varde, 0, 100)))
attr(df, "tillganglighetsdatum") <- as.Date(NA_character_)
setNames(list(df), installningar$dataset)
