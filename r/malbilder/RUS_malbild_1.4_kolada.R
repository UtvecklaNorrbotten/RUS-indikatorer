# ---- Föräldrapenning, VAB och UVAS från Kolada ----

# Samma v3-uttag, fyrställiga geografikoder och könskoder som hamta_kolada.R.
kpi <- installningar$tableId
kon <- if (kpi == "N02797") c(T = "Totalt", K = "Kvinnor", M = "Män") else c(T = "Totalt")
geografier <- filter(region_tabell, Regionkod %in% unlist(installningar$regionCodes))
api <- "https://api.kolada.se/v3"
metadata <- httr2::request(paste0(api, "/kpi/", kpi)) |>
  httr2::req_retry(max_tries = 3) |>
  httr2::req_timeout(20) |>
  httr2::req_perform() |>
  httr2::resp_body_json(simplifyVector = FALSE)

stopifnot(
  length(metadata$values) == 1L,
  identical(metadata$values[[1L]]$id, kpi),
  identical(metadata$values[[1L]]$is_divided_by_gender, length(kon) == 3L)
)

svar <- httr2::request(paste0(
  api, "/data/kpi/", kpi, "/municipality/",
  paste(geografier$Regionkod_kolada, collapse = ",")
)) |>
  httr2::req_retry(max_tries = 3) |>
  httr2::req_timeout(40) |>
  httr2::req_perform() |>
  httr2::resp_body_json(simplifyVector = FALSE)

stopifnot(
  length(svar$values) > 0L, length(svar$values) == svar$count,
  is.null(svar$next_url)
)

statistik <- bind_rows(lapply(svar$values, function(rad) {
  stopifnot(identical(rad$kpi, kpi), rad$municipality %in% geografier$Regionkod_kolada)
  bind_rows(lapply(rad$values, function(cell) {
    stopifnot(cell$gender %in% names(kon))
    varde <- if (isTRUE(cell$isdeleted) || is.null(cell$value)) NA_real_ else cell$value
    tibble(
      Ar = as.integer(rad$period), Regionkod_kolada = rad$municipality,
      Kon = unname(kon[cell$gender]), Varde = varde
    )
  }))
})) |>
  left_join(select(geografier, Regionkod, Regionkod_kolada, Region), by = "Regionkod_kolada")

if (kpi == "N02797") {
  # Blad1 flaggar Arjeplog. Kolada skickar ett numeriskt nollvärde för de
  # prickade uppgifterna; behåll luckan också i exporten.
  statistik <- statistik |>
    filter(Ar >= 2008L) |>
    mutate(Varde = replace(Varde, Regionkod == "2506" & Kon == "Kvinnor" &
                             !is.na(Varde) & Varde == 0, NA_real_))
}

stopifnot(
  all(is.na(statistik$Varde) | between(statistik$Varde, 0, 100)),
  setequal(statistik$Kon, unname(kon)),
  all(geografier$Regionkod %in% statistik$Regionkod[is.finite(statistik$Varde)])
)

# KPI-metadata beskriver nästa planerade publicering, även när historik revideras.
attr(statistik, "dataset_metadata") <- tibble(
  Kalla_id = kpi, Kalla_uppdaterad_datum = as.Date(NA_character_)
)
attr(statistik, "styrande_kalla") <- kpi
attr(statistik, "tillganglighetsdatum") <- as.Date(NA_character_)

setNames(list(statistik), installningar$dataset)
