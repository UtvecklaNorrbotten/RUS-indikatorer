# ---- Läs Koladas KPI-metadata före datahämtning ----

kolada_hamta_data <- function(kpi, geografier, kon) {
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

  bind_rows(lapply(svar$values, function(rad) {
    stopifnot(identical(rad$kpi, kpi), rad$municipality %in% geografier$Regionkod_kolada)
    bind_rows(lapply(rad$values, function(cell) {
      stopifnot(cell$gender %in% names(kon))
      saknas <- isTRUE(cell$isdeleted) || identical(cell$status, "Privacy") || is.null(cell$value)
      varde <- if (saknas) NA_real_ else cell$value
      tibble(
        Ar = as.integer(rad$period), Regionkod_kolada = rad$municipality,
        Kon = unname(kon[cell$gender]), Varde = varde
      )
    }))
  })) |>
    left_join(select(geografier, Regionkod, Regionkod_kolada, Region), by = "Regionkod_kolada")
}
