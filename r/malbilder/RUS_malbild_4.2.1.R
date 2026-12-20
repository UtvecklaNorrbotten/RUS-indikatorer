# ---- Läs Koladas metadata innan data hämtas ----

kpi <- c(N07710 = "Normalladdare", N07711 = "Snabbladdare",
         N07712 = "Supersnabbladdare", N07713 = "Totalt")
meta <- httr2::request(paste0("https://api.kolada.se/v3/kpi/", paste(names(kpi), collapse = ","))) |>
  httr2::req_retry(max_tries = 3) |>
  httr2::req_timeout(60) |>
  httr2::req_perform() |>
  httr2::resp_body_json()
stopifnot(setequal(vapply(meta$values, function(x) x$id, ""), names(kpi)),
          all(vapply(meta$values, function(x) grepl("laddpunkter", x$title, ignore.case = TRUE), TRUE)))
kommuner <- unlist(installningar$regionCodes)
svar <- httr2::request(paste0("https://api.kolada.se/v3/data/kpi/", paste(names(kpi), collapse = ","),
                              "/municipality/", paste(kommuner, collapse = ","))) |>
  httr2::req_retry(max_tries = 3) |>
  httr2::req_timeout(60) |>
  httr2::req_perform() |>
  httr2::resp_body_json()
stopifnot(length(svar$values) == svar$count, is.null(svar$next_url))
laddpunkter <- bind_rows(lapply(svar$values, function(rad) {
  cell <- Filter(function(x) identical(x$gender, "T"), rad$values)
  stopifnot(length(cell) == 1L, rad$kpi %in% names(kpi))
  cell <- cell[[1]]
  varde <- if (isTRUE(cell$isdeleted) || is.null(cell$value)) NA_real_ else cell$value
  tibble(Ar = as.integer(rad$period), Regionkod = rad$municipality,
         Laddkategori = unname(kpi[rad$kpi]), Varde = varde)
})) |>
  left_join(select(region_tabell, Regionkod, Region), by = "Regionkod")
stopifnot(all(is.na(laddpunkter$Varde) | laddpunkter$Varde >= 0),
          setequal(kommuner, laddpunkter$Regionkod), 2023L %in% laddpunkter$Ar)
# KPI-metadata anger nästa publicering, inte senaste dataändring.
attr(laddpunkter, "tillganglighetsdatum") <- as.Date(NA_character_)
list(Laddpunkter = laddpunkter)
