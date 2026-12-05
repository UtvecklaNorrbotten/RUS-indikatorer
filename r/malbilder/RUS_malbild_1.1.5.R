# ---- Hämta RF:s färdiga kommunnyckeltal, utan separat nämnare ----

filer <- rf_arsfiler()
ar <- as.integer(names(filer))
kommuner <- filter(region_tabell, Regionkod %in% unlist(installningar$regionCodes))
lok <- bind_rows(lapply(seq_along(filer), function(i) {
  fil <- tempfile(fileext = ".xlsx")
  on.exit(unlink(fil))
  httr2::request(filer[i]) |>
    httr2::req_retry(max_tries = 3) |>
    httr2::req_timeout(60) |>
    httr2::req_perform(path = fil)
  blad <- readxl::excel_sheets(fil)
  blad <- blad[tolower(blad) == "tabell kommun"]
  stopifnot(length(blad) == 1L)
  rubrik <- readxl::read_excel(fil, sheet = blad, col_names = FALSE, n_max = 1,
                              .name_repair = "minimal")[[1]][1]
  stopifnot(grepl(as.character(ar[i]), rubrik, fixed = TRUE),
            grepl("7–25", rubrik, fixed = TRUE), grepl("per 100", rubrik, fixed = TRUE))
  df <- readxl::read_excel(fil, sheet = blad, skip = 3, col_types = "text",
                           na = c("", "..", "..."))
  stopifnot(all(c("Kommun", "Totalt", "Flickor", "Pojkar") %in% names(df)))
  df <- df |>
    mutate(Kommun = trimws(Kommun)) |>
    inner_join(kommuner, by = c("Kommun" = "Region")) |>
    pivot_longer(c(Totalt, Flickor, Pojkar), names_to = "Kon", values_to = "Varde") |>
    transmute(Ar = ar[i], Regionkod, Region = Kommun,
              Kon = recode(Kon, Flickor = "Kvinnor", Pojkar = "Män"),
              Varde = as.numeric(Varde))
  stopifnot(nrow(df) == nrow(kommuner) * 3L, !anyDuplicated(df[c("Regionkod", "Kon")]))
  df
}))
stopifnot(all(is.na(lok$Varde) | between(lok$Varde, 0, 100)), any(is.finite(lok$Varde)))
# Källsidans uppdateringsdatum är inte en daterad dataversion för arbetsböckerna.
attr(lok, "tillganglighetsdatum") <- as.Date(NA_character_)
list(LOK_deltagare = lok)
