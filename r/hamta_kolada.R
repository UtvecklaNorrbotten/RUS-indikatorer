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

  # Koladas v3-API accepterar högst 25 geografier per anrop.
  koder <- geografier$Regionkod_kolada
  stopifnot(length(koder) > 0L, !anyDuplicated(koder))
  grupper <- split(koder, (seq_along(koder) - 1L) %/% 25L)
  rader <- lapply(grupper, function(grupp) {
    svar <- httr2::request(paste0(
      api, "/data/kpi/", kpi, "/municipality/", paste(grupp, collapse = ",")
    )) |>
      httr2::req_retry(max_tries = 3) |>
      httr2::req_timeout(40) |>
      httr2::req_perform() |>
      httr2::resp_body_json(simplifyVector = FALSE)

    stopifnot(
      length(svar$values) > 0L, length(svar$values) == svar$count,
      is.null(svar$next_url)
    )
    stopifnot(all(vapply(svar$values, function(rad) rad$municipality %in% grupp, logical(1))))
    svar$values
  })

  bind_rows(lapply(unlist(rader, recursive = FALSE, use.names = FALSE), function(rad) {
    stopifnot(identical(rad$kpi, kpi))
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
